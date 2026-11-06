import "server-only";

import { getAnalysisTemplate } from "@/lib/assessment/templates";
import { recordApp } from "@/lib/logging/record";
import type { Coordinates } from "@/lib/map/schema";
import { geocodePlace, haversineMeters, reverseGeocodeAdmin, type AdminArea } from "@/lib/mapbox/search";
import { cached, pointKey } from "@/lib/poi/cache";
import {
  businessRelevance,
  capStatusForTier,
  categorizeOsm,
  classifyOutlook,
  confidenceForTier,
  isGovernmentHost,
  MAX_DEVELOPMENTS,
  OSM_SOURCE_BASE,
  osmStatus,
  overpassQuery,
  TRANSPORT_RADIUS_METERS,
  type OsmElement,
} from "@/lib/site-context/developments";
import { searchCitedDevelopments } from "@/lib/site-context/cited-search";
import { hazardProvidersFor } from "@/lib/site-context/hazards";
import {
  SITE_CONTEXT_VERSION,
  type ContextGap,
  type ContextSource,
  type Development,
  type DevelopmentCategory,
  type DevelopmentStatus,
  type SiteContext,
} from "@/lib/site-context/schema";
import { fetchSourcePage, normalizeText } from "@/lib/site-context/source-page";

const OVERPASS_URLS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
];
const OVERPASS_TIMEOUT_MS = 20_000;
const OVERPASS_CACHE_TTL_MS = 6 * 60 * 60 * 1000;
/** Mapbox feature types too coarse to place a project. A city centroid is not a project location. */
const COARSE_FEATURES = new Set(["country", "region", "district", "place", "locality", "postcode", "neighborhood"]);

export type ResearchSiteContextInput = {
  site: SiteContext["site"];
  businessCategoryId: string | null;
  actorId?: string;
};

/** Public instances are fair-use and often busy, so each gets a short turn before the next. */
function overpassEndpoints() {
  const override = process.env.OVERPASS_API_URL?.trim();
  return override ? [override] : OVERPASS_URLS;
}

async function fetchOsmDevelopments(center: Coordinates, radius: number) {
  return cached(`overpass:${pointKey(center.latitude, center.longitude)}:${radius}`, OVERPASS_CACHE_TTL_MS, async () => {
    const body = new URLSearchParams({ data: overpassQuery(center, radius, TRANSPORT_RADIUS_METERS) });
    let lastError: unknown = null;
    for (const endpoint of overpassEndpoints()) {
      try {
        const response = await fetch(endpoint, {
          method: "POST",
          body,
          signal: AbortSignal.timeout(OVERPASS_TIMEOUT_MS),
          headers: { "User-Agent": "SiteDecide/1.0 (location assessment)", Accept: "application/json" },
        });
        if (!response.ok) throw new Error(`Overpass request to ${endpoint} failed with status ${response.status}.`);
        return ((await response.json()) as { elements: OsmElement[] }).elements;
      } catch (error) {
        lastError = error;
      }
    }
    throw lastError ?? new Error("No Overpass endpoint is configured.");
  });
}

function osmDevelopments(
  elements: OsmElement[],
  center: Coordinates,
  context: { template: ReturnType<typeof getAnalysisTemplate>; radius: number; retrievedAt: string; now: Date },
) {
  const nearest = new Map<string, { development: Development; source: ContextSource }>();
  for (const element of elements) {
    const tags = element.tags ?? {};
    const name = tags.name?.trim();
    const point = element.center ?? (element.lat !== undefined && element.lon !== undefined ? { lat: element.lat, lon: element.lon } : null);
    const category = categorizeOsm(tags);
    if (!name || !point || !category) continue;

    const distanceMeters = Math.round(haversineMeters(center, { latitude: point.lat, longitude: point.lon }));
    if (category !== "transport" && distanceMeters > context.radius) continue;

    const key = `${category}:${name.toLowerCase()}`;
    const existing = nearest.get(key);
    if (existing && (existing.development.distanceMeters ?? Infinity) <= distanceMeters) continue;

    const editedAt = element.timestamp ?? null;
    const { status, outlook } = classifyOutlook(osmStatus(tags), editedAt, context.now);
    const sourceId = `osm-${element.type}-${element.id}`;
    nearest.set(key, {
      source: {
        ...OSM_SOURCE_BASE,
        id: sourceId,
        url: `https://www.openstreetmap.org/${element.type}/${element.id}`,
        title: name,
        publishedAt: editedAt,
        retrievedAt: context.retrievedAt,
      },
      development: {
        id: sourceId,
        name,
        category,
        status,
        latitude: point.lat,
        longitude: point.lon,
        distanceMeters,
        expectedCompletion: tags.opening_date ?? null,
        actualCompletion: null,
        developerOrAgency: tags.developer ?? tags.operator ?? null,
        publishedAt: editedAt,
        lastVerifiedAt: context.retrievedAt,
        outlook,
        businessRelevance: businessRelevance(category, context.template),
        confidence: confidenceForTier("mapped", true),
        sourceIds: [sourceId],
      },
    });
  }
  return [...nearest.values()]
    .sort((a, b) => (a.development.distanceMeters ?? 0) - (b.development.distanceMeters ?? 0))
    .slice(0, MAX_DEVELOPMENTS);
}

/**
 * Hazard screening and mapped developments for the locked site. Every record
 * comes from a provider response. Nothing here feeds the assessment scores.
 */
export async function researchSiteContext(input: ResearchSiteContextInput): Promise<SiteContext> {
  const template = getAnalysisTemplate(input.businessCategoryId);
  const center = { latitude: input.site.latitude, longitude: input.site.longitude };
  const now = new Date();
  const retrievedAt = now.toISOString();
  const gaps: ContextGap[] = [];
  const warn = (operation: string, error: unknown) =>
    recordApp({ level: "warn", service: "site-context", error, actorId: input.actorId, metadata: { operation } });

  let admin: AdminArea | null = null;
  try {
    admin = await reverseGeocodeAdmin(center);
  } catch (error) {
    await warn("reverse-geocode", error);
  }

  const { local, providers } = hazardProvidersFor(admin?.countryCode ?? null);
  if (local.length === 0) {
    gaps.push({
      layer: "hazards",
      text: "No local or national hazard map is connected for this country yet. Results below are global screening data, not a property-level assessment. Check the official local hazard map before committing.",
    });
  }

  const [hazardResults, osm] = await Promise.all([
    Promise.all(
      providers.map(async (provider) => {
        try {
          return await provider.screen({ point: center, admin, retrievedAt });
        } catch (error) {
          await warn(`hazard:${provider.id}`, error);
          return { hazards: [], sources: [], gaps: [`${provider.id} could not be reached, so its hazard data is missing.`] };
        }
      }),
    ),
    fetchOsmDevelopments(center, template.outlookRadiusMeters).catch(async (error) => {
      await warn("overpass", error);
      gaps.push({ layer: "developments", text: "OpenStreetMap could not be reached, so mapped construction and proposals are missing." });
      return null;
    }),
  ]);

  const mapped = osm ? osmDevelopments(osm, center, { template, radius: template.outlookRadiusMeters, retrievedAt, now }) : [];
  gaps.push({
    layer: "developments",
    text: "No official development or permit register is connected for this country yet. Mapped projects are incomplete. A missing project is not evidence that nothing is planned.",
  });
  const cited = await searchCitedDevelopments({
    site: input.site,
    admin,
    businessCategoryId: input.businessCategoryId,
    radiusMeters: template.outlookRadiusMeters,
    actorId: input.actorId,
    now,
    retrievedAt,
  }).catch(async (error) => {
    await warn("cited-search", error);
    return {
      developments: [],
      sources: [],
      gaps: [{ layer: "developments" as const, text: "The search for announced projects did not finish. This is not a finding that nothing is planned." }],
    };
  });
  gaps.push({
    layer: "hazards",
    text: "A missing hazard category, a failed lookup, or no recorded events is not evidence that this address is safe. Area ratings are not a parcel clearance.",
  });

  return {
    version: SITE_CONTEXT_VERSION,
    site: input.site,
    countryCode: admin?.countryCode ?? null,
    adminLabel: admin?.label ?? null,
    retrievedAt,
    templateId: template.id,
    radiusMeters: template.outlookRadiusMeters,
    transportRadiusMeters: TRANSPORT_RADIUS_METERS,
    developments: [...mapped.map((entry) => entry.development), ...cited.developments].slice(0, 40),
    hazards: hazardResults.flatMap((result) => result.hazards),
    gaps: [
      ...gaps,
      ...cited.gaps,
      ...hazardResults.flatMap((result) => result.gaps.map((text) => ({ layer: "hazards" as const, text }))),
    ],
    sources: [
      ...hazardResults.flatMap((result) => result.sources),
      ...mapped.map((entry) => entry.source),
      ...cited.sources,
    ],
  };
}

export type CitedDevelopmentInput = {
  name: string;
  category: DevelopmentCategory;
  status: DevelopmentStatus;
  sourceUrl: string;
  publisherType: "official" | "developer" | "news";
  developerOrAgency?: string;
  expectedCompletion?: string;
  locationQuery?: string;
};

/** A citation that failed verification. The message is safe to show the model and the user. */
export class CitationRejectedError extends Error {}

export type CitedDevelopmentResult = {
  context: SiteContext;
  added: Development;
  /** Claims the source did not support, so they were dropped or downgraded. */
  adjustments: string[];
};

/**
 * Add a project from a cited web page. The page is fetched and only claims it
 * states are kept. Missing or unsupported fields become null or unknown.
 */
export async function addCitedDevelopment(
  context: SiteContext,
  input: CitedDevelopmentInput,
  businessCategoryId: string | null,
): Promise<CitedDevelopmentResult> {
  if (context.developments.length >= MAX_DEVELOPMENTS) {
    throw new CitationRejectedError("The outlook already lists the maximum number of projects.");
  }
  const page = await fetchSourcePage(input.sourceUrl).catch((error: unknown) => {
    throw new CitationRejectedError(
      `The source page could not be read${error instanceof Error ? `: ${error.message}` : "."}`,
    );
  });
  const name = input.name.trim();
  if (!page.text.includes(normalizeText(name))) {
    throw new CitationRejectedError(`The source page does not mention "${name}". Cite a page that names the project.`);
  }

  const adjustments: string[] = [];
  let tier: ContextSource["tier"] = input.publisherType;
  if (tier === "official" && !isGovernmentHost(page.hostname)) {
    tier = "news";
    adjustments.push(`${page.hostname} is not a government domain, so it is treated as a secondary source.`);
  }

  let status = capStatusForTier(input.status, tier);
  if (status !== input.status) adjustments.push("A news source alone cannot confirm approval or construction, so the status is announced.");

  const developerOrAgency =
    input.developerOrAgency && page.text.includes(normalizeText(input.developerOrAgency)) ? input.developerOrAgency.trim() : null;
  if (input.developerOrAgency && !developerOrAgency) adjustments.push("The developer or agency is not named on the page, so it was dropped.");

  const completionYear = input.expectedCompletion?.match(/\b(19|20)\d{2}\b/)?.[0];
  const expectedCompletion = completionYear && page.text.includes(completionYear) ? input.expectedCompletion!.trim() : null;
  if (input.expectedCompletion && !expectedCompletion) adjustments.push("The completion date is not stated on the page, so it was dropped.");

  let latitude: number | null = null;
  let longitude: number | null = null;
  let distanceMeters: number | null = null;
  if (input.locationQuery) {
    const center = { latitude: context.site.latitude, longitude: context.site.longitude };
    const [hit] = await geocodePlace(input.locationQuery, {
      country: context.countryCode ?? undefined,
      proximity: center,
      limit: 1,
    }).catch(() => []);
    const distance = hit ? haversineMeters(center, hit) : Infinity;
    const limit = input.category === "transport" ? context.transportRadiusMeters : context.radiusMeters;
    if (hit && !COARSE_FEATURES.has(hit.featureType ?? "") && distance <= limit) {
      latitude = hit.latitude;
      longitude = hit.longitude;
      distanceMeters = Math.round(distance);
    } else {
      adjustments.push("The location could not be placed precisely within the outlook radius, so no map pin or distance is shown.");
    }
  }

  const now = new Date();
  const retrievedAt = now.toISOString();
  const outlook = classifyOutlook(status, page.publishedAt, now);
  if (outlook.status !== status) adjustments.push(`No publication date within the last 24 months was found, so the project is listed under Needs verification.`);
  status = outlook.status;

  const existing = context.sources.find((source) => source.url === page.url);
  const sourceId = existing?.id ?? `web-${context.sources.length + 1}-${page.hostname}`;
  const source: ContextSource = existing ?? {
    id: sourceId,
    provider: page.hostname,
    url: page.url,
    title: page.title,
    tier,
    publishedAt: page.publishedAt,
    retrievedAt,
    coverage: "One cited page about this project.",
    limitation:
      tier === "news"
        ? "Secondary source. Confirm with the developer or the responsible agency."
        : "Statements by the publisher. Plans and dates can change.",
  };

  const template = getAnalysisTemplate(businessCategoryId);
  const added: Development = {
    id: `${sourceId}-${context.developments.length + 1}`,
    name,
    category: input.category,
    status,
    latitude,
    longitude,
    distanceMeters,
    expectedCompletion,
    actualCompletion: null,
    developerOrAgency,
    publishedAt: page.publishedAt,
    lastVerifiedAt: retrievedAt,
    outlook: outlook.outlook,
    businessRelevance: businessRelevance(input.category, template),
    confidence: confidenceForTier(tier, latitude !== null),
    sourceIds: [sourceId],
  };

  return {
    context: {
      ...context,
      developments: [...context.developments, added],
      sources: existing ? context.sources : [...context.sources, source],
    },
    added,
    adjustments,
  };
}
