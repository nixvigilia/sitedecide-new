import "server-only";

import type { Coordinates } from "@/lib/map/schema";
import { haversineMeters, type AdminArea } from "@/lib/mapbox/search";
import { cached, pointKey } from "@/lib/poi/cache";
import type { ContextSource, Hazard, HazardCategory, HazardIncident } from "@/lib/site-context/schema";

const DAY_MS = 24 * 60 * 60 * 1000;
const THINKHAZARD = "https://thinkhazard.org";
const USGS_EVENTS = "https://earthquake.usgs.gov/fdsnws/event/1/query";

export const EARTHQUAKE_RADIUS_KM = 100;
export const EARTHQUAKE_MIN_MAGNITUDE = 5;
const EARTHQUAKE_SINCE = "1976-01-01";
const MAX_INCIDENTS = 10;

export type HazardScreen = { hazards: Hazard[]; sources: ContextSource[]; gaps: string[] };

/**
 * A hazard data provider. Local providers are tried before global ones and
 * are registered only once their reuse terms allow commercial use.
 */
export type HazardProvider = {
  id: string;
  scope: "local" | "national" | "global";
  covers(countryCode: string | null): boolean;
  screen(input: { point: Coordinates; admin: AdminArea | null; retrievedAt: string }): Promise<HazardScreen>;
};

const THINKHAZARD_TYPES: Record<string, { category: HazardCategory; label: string }> = {
  FL: { category: "river_flood", label: "River flood" },
  UF: { category: "urban_flood", label: "Urban flood" },
  CF: { category: "coastal_flood", label: "Coastal flood" },
  EQ: { category: "earthquake", label: "Earthquake" },
  LS: { category: "landslide", label: "Landslide" },
  TS: { category: "tsunami", label: "Tsunami" },
  VA: { category: "volcano", label: "Volcano" },
  CY: { category: "tropical_cyclone", label: "Tropical cyclone" },
  DG: { category: "water_scarcity", label: "Water scarcity" },
  EH: { category: "extreme_heat", label: "Extreme heat" },
  WF: { category: "wildfire", label: "Wildfire" },
};

const LEVEL_ORDER: Record<string, number> = { HIG: 0, MED: 1, LOW: 2, VLO: 3 };

type Division = { code: number; admin0: string; admin1?: string; admin2?: string; url: string };

async function getJson<T>(url: string, timeoutMs = 15_000): Promise<T> {
  const response = await fetch(url, {
    signal: AbortSignal.timeout(timeoutMs),
    headers: { Accept: "application/json", "User-Agent": "SiteDecide/1.0 (location assessment)" },
  });
  if (!response.ok) throw new Error(`Request failed with status ${response.status}.`);
  return (await response.json()) as T;
}

function same(a: string | undefined, b: string) {
  return !!a && a.localeCompare(b, "en", { sensitivity: "base" }) === 0;
}

/** Match Mapbox admin names to a ThinkHazard division, most specific first, falling back to the country. */
async function resolveDivision(admin: AdminArea): Promise<Division | null> {
  const country = admin.country;
  if (!country) return null;
  const search = (query: string) =>
    cached(`thinkhazard:division:${query.toLowerCase()}`, DAY_MS, () =>
      getJson<{ data: Division[] }>(`${THINKHAZARD}/en/administrativedivision?q=${encodeURIComponent(query)}`),
    );

  for (const name of admin.names) {
    const { data } = await search(name);
    const match = data.find(
      (division) => same(division.admin0, country) && (same(division.admin2, name) || same(division.admin1, name)),
    );
    if (match) return match;
  }
  const { data } = await search(country);
  return data.find((division) => same(division.admin0, country) && !division.admin1) ?? null;
}

function divisionLevel(division: Division) {
  if (division.admin2) return { name: `${division.admin2}, ${division.admin1}, ${division.admin0}`, level: "district (ADM2)" };
  if (division.admin1) return { name: `${division.admin1}, ${division.admin0}`, level: "region (ADM1)" };
  return { name: division.admin0, level: "country (ADM0)" };
}

/** SiteDecide's own wording. ThinkHazard recommendation text is CC-BY-SA and is linked, not copied. */
function businessNote(level: string, scope: string) {
  if (scope === "country") {
    return "Country-wide rating: the highest level found anywhere in the country, so it can overstate the hazard at this site. Use it only to know which hazards to check on the official local hazard map.";
  }
  switch (level) {
    case "HIG":
      return `Rated high for the whole ${scope}. Ask the landlord and the local authority about past events at this address, and price mitigation or insurance before committing.`;
    case "MED":
      return `Rated medium for the whole ${scope}. Check the local hazard map for this street before signing a lease or buying.`;
    default:
      return `Rated low for the whole ${scope}. A low area rating does not rule out exposure at this address.`;
  }
}

export const thinkHazardProvider: HazardProvider = {
  id: "thinkhazard",
  scope: "global",
  covers: () => true,
  async screen({ admin, retrievedAt }) {
    const division = admin ? await resolveDivision(admin) : null;
    if (!division) {
      return {
        hazards: [],
        sources: [],
        gaps: ["The site's administrative area could not be matched to a ThinkHazard! division, so no hazard screen ran."],
      };
    }
    const levels = await cached(`thinkhazard:report:${division.code}`, DAY_MS, () =>
      getJson<Array<{ hazardtype: { mnemonic: string }; hazardlevel: { mnemonic: string; title: string } }>>(
        `${THINKHAZARD}/en/report/${division.code}.json`,
      ),
    );
    const { name, level } = divisionLevel(division);
    const scope = level.split(" ")[0];
    const source: ContextSource = {
      id: "thinkhazard",
      provider: "ThinkHazard! (GFDRR)",
      url: division.url,
      title: `Hazard levels for ${name}`,
      tier: "official",
      publishedAt: null,
      retrievedAt,
      coverage: `Classified hazard levels for ${name}, at ${level} resolution.`,
      limitation:
        "Screening only. One level covers the whole administrative area, not this property. Hazard levels are CC BY; the underlying datasets keep their own licences.",
    };
    const hazards = levels
      .filter((entry) => THINKHAZARD_TYPES[entry.hazardtype.mnemonic] && entry.hazardlevel.mnemonic in LEVEL_ORDER)
      .sort((a, b) => LEVEL_ORDER[a.hazardlevel.mnemonic] - LEVEL_ORDER[b.hazardlevel.mnemonic])
      .map((entry): Hazard => {
        const type = THINKHAZARD_TYPES[entry.hazardtype.mnemonic];
        return {
          id: `thinkhazard-${entry.hazardtype.mnemonic}`,
          category: type.category,
          label: type.label,
          classification: entry.hazardlevel.title,
          evidence: "modeled",
          coverage: name,
          resolution: level,
          datasetVersion: null,
          publishedAt: null,
          retrievedAt,
          limitation:
            scope === "country"
              ? "The site could not be matched to a smaller area, so this is the country's highest level. Not a property-level finding."
              : "Area-wide classification from global and regional hazard models. Not a property-level finding.",
          businessNote: businessNote(entry.hazardlevel.mnemonic, scope),
          incidents: [],
          sourceIds: [source.id],
        };
      });
    return { hazards, sources: hazards.length > 0 ? [source] : [], gaps: [] };
  },
};

type UsgsFeature = {
  id: string;
  properties: { mag: number | null; place: string | null; time: number; url: string | null };
  geometry: { coordinates: [number, number, number] };
};

export const usgsEarthquakeProvider: HazardProvider = {
  id: "usgs-earthquakes",
  scope: "global",
  covers: () => true,
  async screen({ point, retrievedAt }) {
    const url = new URL(USGS_EVENTS);
    for (const [key, value] of Object.entries({
      format: "geojson",
      latitude: String(point.latitude),
      longitude: String(point.longitude),
      maxradiuskm: String(EARTHQUAKE_RADIUS_KM),
      minmagnitude: String(EARTHQUAKE_MIN_MAGNITUDE),
      starttime: EARTHQUAKE_SINCE,
      orderby: "magnitude",
      limit: "200",
    })) {
      url.searchParams.set(key, value);
    }
    const data = await cached(`usgs:${pointKey(point.latitude, point.longitude)}`, DAY_MS, () =>
      getJson<{ features: UsgsFeature[] }>(url.toString()),
    );
    const source: ContextSource = {
      id: "usgs-earthquakes",
      provider: "USGS Earthquake Catalog",
      url: "https://earthquake.usgs.gov/fdsnws/event/1/",
      title: null,
      tier: "official",
      publishedAt: null,
      retrievedAt,
      coverage: `Recorded earthquakes of magnitude ${EARTHQUAKE_MIN_MAGNITUDE} or more within ${EARTHQUAKE_RADIUS_KM} km since ${EARTHQUAKE_SINCE.slice(0, 4)}.`,
      limitation: "Past events only. Says nothing about ground conditions, faults, or building performance at this address.",
    };
    const incidents: HazardIncident[] = data.features.slice(0, MAX_INCIDENTS).map((feature) => {
      const [longitude, latitude] = feature.geometry.coordinates;
      return {
        label: feature.properties.place ?? "Earthquake",
        latitude,
        longitude,
        distanceMeters: Math.round(haversineMeters(point, { latitude, longitude })),
        occurredAt: new Date(feature.properties.time).toISOString(),
        magnitude: feature.properties.mag,
        url: feature.properties.url,
      };
    });
    const count = data.features.length;
    const strongest = incidents[0];
    const hazard: Hazard = {
      id: "usgs-earthquakes",
      category: "earthquake",
      label: "Recorded earthquakes",
      classification:
        count === 0
          ? "None recorded"
          : `${count} event${count === 1 ? "" : "s"}${strongest?.magnitude ? `, strongest M${strongest.magnitude.toFixed(1)}` : ""}`,
      evidence: "historical",
      coverage: `${EARTHQUAKE_RADIUS_KM} km around the site`,
      resolution: "Individual epicentres",
      datasetVersion: null,
      publishedAt: null,
      retrievedAt,
      limitation: source.limitation,
      businessNote:
        count === 0
          ? "No strong earthquakes recorded nearby in this period. That is history, not a guarantee."
          : "Strong shaking has happened within reach of this site. Ask about the building's structural assessment and insurance terms.",
      incidents,
      sourceIds: [source.id],
    };
    return { hazards: [hazard], sources: [source], gaps: [] };
  },
};

/** Country-specific providers go here once their licences are confirmed. Empty for now. */
const LOCAL_PROVIDERS: HazardProvider[] = [];
const GLOBAL_PROVIDERS: HazardProvider[] = [thinkHazardProvider, usgsEarthquakeProvider];

export function hazardProvidersFor(countryCode: string | null) {
  const local = LOCAL_PROVIDERS.filter((provider) => provider.covers(countryCode));
  return { local, providers: [...local, ...GLOBAL_PROVIDERS] };
}
