/**
 * Plain-language comparison of two or three saved places for one business.
 * It reads suitability and a few stored counts. It does not score or rank.
 */

import type { SiteAssessment } from "@/lib/assessment/schema";
import type { SuitabilityResult } from "@/lib/assessment/suitability";
import { getAnalysisTemplate } from "@/lib/assessment/templates";
import { haversineMeters } from "@/lib/mapbox/search";
import type { SiteContext } from "@/lib/site-context/schema";

const listFormat = new Intl.ListFormat("en", { style: "long", type: "conjunction" });

const STATUS_RANK = {
  promising_indicators: 2,
  mixed_indicators: 1,
  significant_concerns: 0,
  insufficient_evidence: -1,
} as const;

export type ComparisonPlace = {
  id: string;
  title: string;
  placeName: string | null;
  latitude: number;
  longitude: number;
  assessment: SiteAssessment;
  suitability: SuitabilityResult;
  siteContext: SiteContext | null;
};

export type PlaceDifference = {
  topic: string;
  text: string;
};

export type PlaceComparison =
  | {
      ok: true;
      businessLabel: string;
      title: string;
      headline: string;
      differences: PlaceDifference[];
      nextStep: string;
      places: { id: string; name: string; statusLabel: string }[];
    }
  | { ok: false; message: string };

type NamedPlace = ComparisonPlace & { name: string };

/** Keep the locked site when it is already saved, then fill with the newest matches. */
export function selectPlacesToCompare<T extends { id: string; templateId: string; latitude: number; longitude: number }>(
  places: T[],
  input: { templateId: string; locked: { latitude: number; longitude: number } | null },
): T[] {
  const same = places.filter((place) => place.templateId === input.templateId);
  const locked = input.locked
    ? same.find((place) => haversineMeters(input.locked!, place) <= 150)
    : undefined;
  const rest = same.filter((place) => place.id !== locked?.id);
  return (locked ? [locked, ...rest] : rest).slice(0, 3);
}

export function comparePlaces(places: ComparisonPlace[]): PlaceComparison {
  if (places.length < 2 || places.length > 3) {
    return { ok: false, message: "Pick two or three saved places." };
  }
  const templateIds = new Set(places.map((place) => place.assessment.templateId));
  if (templateIds.size > 1) {
    return { ok: false, message: "These are different businesses. Compare places for the same business." };
  }

  const template = getAnalysisTemplate(places[0]?.assessment.templateId);
  const named = withNames(places);
  const business = template.label.toLowerCase();
  const names = named.map((place) => place.name);
  const title =
    names.length === 2
      ? `${names[0]} versus ${names[1]}, for this ${business}`
      : `${listFormat.format(names)}, for this ${business}`;

  const differences = [
    hazardDifference(named),
    competitorDifference(named, template.plural),
    travelDifference(named, "walking", "People who can walk here"),
    travelDifference(named, "driving", "People who can drive here"),
    transitDifference(named),
  ].filter((difference): difference is PlaceDifference => difference !== null);

  return {
    ok: true,
    businessLabel: template.label,
    title,
    headline: headline(named, business),
    differences: differences.slice(0, 3).length > 0 ? differences.slice(0, 3) : [closeDifference()],
    nextStep: nextStep(named),
    places: named.map((place) => ({
      id: place.id,
      name: place.name,
      statusLabel: place.suitability.statusLabel,
    })),
  };
}

function withNames(places: ComparisonPlace[]): NamedPlace[] {
  const used = new Map<string, number>();
  const bases = places.map((place) => displayName(place));
  for (const base of bases) used.set(base, (used.get(base) ?? 0) + 1);
  const seen = new Map<string, number>();
  return places.map((place, index) => {
    const base = bases[index] ?? "This place";
    if ((used.get(base) ?? 0) < 2) return { ...place, name: base };
    const next = (seen.get(base) ?? 0) + 1;
    seen.set(base, next);
    const title = place.title.trim();
    return { ...place, name: title && title !== base ? `${base} (${title})` : `${base} (${next})` };
  });
}

function displayName(place: ComparisonPlace) {
  return place.placeName?.trim() || place.title.trim() || place.assessment.site.label;
}

function headline(places: NamedPlace[], business: string) {
  const known = places.filter((place) => place.suitability.status !== "insufficient_evidence");
  const unknown = places.filter((place) => place.suitability.status === "insufficient_evidence");
  if (known.length < 2) {
    return `There is not enough saved evidence on ${listFormat.format(unknown.map((place) => place.name))} to say which place works better for this ${business}.`;
  }
  const sorted = [...known].sort(
    (a, b) => STATUS_RANK[b.suitability.status] - STATUS_RANK[a.suitability.status],
  );
  const best = sorted[0];
  const worst = sorted[sorted.length - 1];
  if (!best || !worst || best.suitability.status === worst.suitability.status) {
    return `${listFormat.format(places.map((place) => place.name))} look similar for this ${business}. These briefs do not establish which location has stronger demand.`;
  }
  if (worst.suitability.status === "significant_concerns") {
    return `${best.name} looks more workable for this ${business}. ${worst.name} has serious risks in the available evidence.`;
  }
  return `${best.name} looks more worth considering for this ${business}. Demand at ${worst.name} is less well supported.`;
}

function nextStep(places: NamedPlace[]) {
  const concern = places.find((place) => place.suitability.status === "significant_concerns");
  const promising = places.find((place) => place.suitability.status === "promising_indicators");
  const focus = concern ?? promising ?? places[0];
  const recommendation = focus?.suitability.recommendations[0]?.text;
  if (recommendation) return recommendation;
  if (concern) return `The available evidence at ${concern.name} includes a serious risk. Competition and travel data do not resolve it.`;
  return `These briefs compare the available evidence. They do not establish rent, confirmed demand, or which location will perform better.`;
}

function closeDifference(): PlaceDifference {
  return {
    topic: "What the briefs show",
    text: "The competitor counts and travel areas on file are close. That does not establish which location has stronger demand.",
  };
}

function competitorDifference(places: NamedPlace[], plural: string): PlaceDifference | null {
  const counts = places.map((place) => {
    const band = place.assessment.direct.bands.find((item) => item.radiusMeters === 1_000);
    if (!place.assessment.direct.retrieved || !band) return { name: place.name, missing: true as const };
    return { name: place.name, missing: false as const, count: band.count, atLeast: band.atLeast };
  });
  if (counts.every((count) => count.missing)) return null;
  const listed = counts.filter((count) => !count.missing);
  const spread =
    listed.length > 0 ? Math.max(...listed.map((count) => count.count)) - Math.min(...listed.map((count) => count.count)) : 0;
  const capped = listed.some((count) => count.atLeast);
  if (counts.every((count) => !count.missing) && spread < 2 && !capped) return null;
  if (counts.every((count) => !count.missing) && spread < 2 && listed.every((count) => count.atLeast === listed[0]?.atLeast)) {
    return null;
  }
  const bits = counts.map((count) =>
    count.missing ? `${count.name} has no listing on file` : `${count.name} has ${count.atLeast ? "at least " : ""}${count.count}`,
  );
  return {
    topic: `${capitalize(plural)} selling the same thing`,
    text: `Within 1 km, ${listFormat.format(bits)} ${plural} listed.`,
  };
}

function travelDifference(
  places: NamedPlace[],
  profile: "walking" | "driving",
  topic: string,
): PlaceDifference | null {
  const areas = places.map((place) => {
    const area = place.assessment.travel.find((item) => item.profile === profile && item.minutes === 10);
    return area ? { name: place.name, km2: area.areaKm2 } : null;
  });
  if (areas.some((area) => area === null)) return null;
  const values = areas.filter((area): area is { name: string; km2: number } => area !== null);
  const largest = Math.max(...values.map((area) => area.km2));
  const smallest = Math.min(...values.map((area) => area.km2));
  if (largest < 0.2 || (largest - smallest) / largest < 0.25) return null;
  const trip = profile === "walking" ? "walk" : "drive";
  return {
    topic,
    text: `${listFormat.format(values.map((area) => `${area.name} covers ${areaText(area.km2)}`))} in a 10-minute ${trip}.`,
  };
}

function hazardDifference(places: NamedPlace[]): PlaceDifference | null {
  const categories = new Map<string, { label: string; byPlace: Map<string, { classification: string; coverage: string }> }>();
  for (const place of places) {
    for (const hazard of place.siteContext?.hazards ?? []) {
      if (hazard.evidence === "historical") continue;
      const entry = categories.get(hazard.category) ?? { label: hazard.label, byPlace: new Map() };
      entry.byPlace.set(place.name, { classification: hazard.classification, coverage: hazard.coverage });
      categories.set(hazard.category, entry);
    }
  }
  for (const entry of categories.values()) {
    const ranked = places.map((place) => {
      const found = entry.byPlace.get(place.name);
      return { name: place.name, rank: found ? hazardRank(found.classification) : 0, found };
    });
    const highest = Math.max(...ranked.map((item) => item.rank));
    const lowest = Math.min(...ranked.map((item) => item.rank));
    if (highest < 3 || highest - lowest < 2) continue;
    const topic = entry.label;
    const described = ranked.map((item) =>
      item.found
        ? `${item.name} is screened as ${item.found.classification.toLowerCase()} (${item.found.coverage})`
        : `${item.name} does not have that level on file`,
    );
    return {
      topic,
      text: `${listFormat.format(described)}. These ratings cover an area, not the address.`,
    };
  }
  return null;
}

function transitDifference(places: NamedPlace[]): PlaceDifference | null {
  const stops = places.map((place) => place.assessment.transitWithinWalk);
  if (stops.some((count) => count === null)) return null;
  const counts = stops.filter((count): count is number => count !== null);
  if (Math.max(...counts) - Math.min(...counts) < 2) return null;
  return {
    topic: "Transit within a short walk",
    text: `${listFormat.format(
      places.map((place, index) => `${place.name} has ${counts[index]} transit stop${counts[index] === 1 ? "" : "s"}`),
    )} within a 10-minute walk.`,
  };
}

function hazardRank(classification: string) {
  const value = classification.toLowerCase();
  if (value.includes("very high")) return 4;
  if (value.includes("high") && !value.includes("low")) return 3;
  if (value.includes("medium")) return 2;
  if (value.includes("low")) return 1;
  return 0;
}

function areaText(km2: number) {
  return `${km2 < 10 ? km2.toFixed(1) : Math.round(km2)} km²`;
}

function capitalize(value: string) {
  return value ? `${value.charAt(0).toUpperCase()}${value.slice(1)}` : value;
}
