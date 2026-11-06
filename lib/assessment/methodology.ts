/**
 * Site assessment methodology. Every score here is a documented calculation
 * over retrieved data. Bump METHODOLOGY_VERSION whenever a formula, constant,
 * or template changes so saved assessments stay comparable.
 *
 * Competition (0-100, higher = less crowded)
 *   density = direct competitors within R ÷ area of a circle of radius R (km²)
 *   R = the radius the listing fully covers (distance of the farthest returned
 *       place when the provider cap is reached, at least MIN_DENSITY_RADIUS_M),
 *       otherwise COMPETITION_RADIUS_M.
 *   score = 100 × (1 − min(1, density ÷ template.saturationPerKm2))
 *   If R is wider than the complete listing, no score is produced. The formula
 *   is unchanged; an incomplete count is not used as density.
 *
 * Accessibility (0-100)
 *   per mode: reachRatio = 10-minute isochrone area ÷ circle at REFERENCE_SPEED_KMH
 *             modeScore = 100 × min(1, reachRatio ÷ FULL_REACH_RATIO)
 *   travel = template-weighted mean of the modes actually computed
 *   transit = 100 × min(1, stops within a 10-minute walk ÷ TRANSIT_TARGET)
 *             (straight-line TRANSIT_FALLBACK_RADIUS_M when no walk area exists)
 *   score = (1 − TRANSIT_SHARE) × travel + TRANSIT_SHARE × transit
 *
 * Amenities (0-100)
 *   per demand generator: min(1, count within DEMAND_RADIUS_M ÷ target)
 *   score = 100 × weighted mean over generators that were retrieved
 *
 * People and market opportunity are insufficient until a population or
 * spending dataset is connected. There is no overall score.
 */

import type { PurchaseChannel } from "@/lib/assessment/operating-model";
import type {
  AssessmentDimension,
  AssessmentFinding,
  AssessmentSource,
  Confidence,
  PlaceGroup,
  SiteAssessment,
  TravelArea,
} from "@/lib/assessment/schema";
import { geometryAreaKm2, geometryContains, type AreaGeometry } from "@/lib/assessment/geometry";
import { ASSESSMENT_TEMPLATE_REVISION, type AnalysisTemplate } from "@/lib/assessment/templates";
import { formatDistance } from "@/lib/format";
import type { IsochroneProfile } from "@/lib/map/schema";

export const METHODOLOGY_VERSION = "2026.11-2";

export const BAND_RADII_M = [500, 1_000, 3_000] as const;
export const COMPETITION_RADIUS_M = 3_000;
export const MIN_DENSITY_RADIUS_M = 150;
export const DEMAND_RADIUS_M = 1_000;
export const TRAVEL_MINUTES = 10;
export const REFERENCE_SPEED_KMH: Record<IsochroneProfile, number> = {
  walking: 4.8,
  cycling: 15,
  driving: 25,
};
export const FULL_REACH_RATIO = 0.6;
export const TRANSIT_TARGET = 5;
export const TRANSIT_SHARE = 0.25;
export const TRANSIT_FALLBACK_RADIUS_M = 800;
const DEFAULT_TRAVEL_WEIGHT = 0.25;
const NEAREST_KEPT = 8;

export type RawPlace = { name: string; latitude: number; longitude: number; distanceMeters: number };
export type RawSearch = { places: RawPlace[]; capped: boolean };

export type GroupInput = {
  key: string;
  label: string;
  role: PlaceGroup["role"];
  categoryIds: string[];
  /** One entry per category id. Null when that request failed. */
  results: (RawSearch | null)[];
};

type MergedGroup = { group: PlaceGroup; places: RawPlace[] };

export function mergeGroup(input: GroupInput, sourceId: string): MergedGroup {
  const retrieved = input.results.filter((result): result is RawSearch => result !== null);
  const seen = new Set<string>();
  const places = retrieved
    .flatMap((result) => result.places)
    .filter((place) => {
      const key = `${place.name.toLocaleLowerCase()}|${place.latitude.toFixed(4)}|${place.longitude.toFixed(4)}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .sort((a, b) => a.distanceMeters - b.distanceMeters);

  const cappedReach = retrieved
    .filter((result) => result.capped && result.places.length > 0)
    .map((result) => Math.max(...result.places.map((place) => place.distanceMeters)));
  const completeWithinMeters = cappedReach.length > 0 ? Math.min(...cappedReach) : null;

  return {
    places,
    group: {
      key: input.key,
      label: input.label,
      role: input.role,
      categoryIds: input.categoryIds,
      retrieved: retrieved.length > 0,
      returned: places.length,
      capped: cappedReach.length > 0,
      completeWithinMeters,
      bands: BAND_RADII_M.map((radiusMeters) => ({
        radiusMeters,
        count: places.filter((place) => place.distanceMeters <= radiusMeters).length,
        atLeast: completeWithinMeters !== null && radiusMeters > completeWithinMeters,
      })),
      nearest: places.slice(0, NEAREST_KEPT).map(({ name, latitude, longitude, distanceMeters }) => ({
        name,
        latitude,
        longitude,
        distanceMeters,
      })),
      sourceId,
    },
  };
}

export function countWithin(merged: MergedGroup, radiusMeters: number) {
  const { completeWithinMeters } = merged.group;
  return {
    count: merged.places.filter((place) => place.distanceMeters <= radiusMeters).length,
    atLeast: completeWithinMeters !== null && radiusMeters > completeWithinMeters,
  };
}

export function travelArea(
  profile: IsochroneProfile,
  minutes: number,
  geometry: AreaGeometry,
  sourceId: string,
): TravelArea {
  const areaKm2 = geometryAreaKm2(geometry);
  const referenceRadiusKm = (REFERENCE_SPEED_KMH[profile] * minutes) / 60;
  const referenceAreaKm2 = Math.PI * referenceRadiusKm ** 2;
  const reachRatio = areaKm2 / referenceAreaKm2;
  return {
    profile,
    minutes,
    areaKm2: round(areaKm2, 2),
    referenceAreaKm2: round(referenceAreaKm2, 2),
    reachRatio: round(reachRatio, 3),
    score: Math.round(100 * Math.min(1, reachRatio / FULL_REACH_RATIO)),
    sourceId,
  };
}

function insufficient(
  id: AssessmentDimension["id"],
  label: string,
  methodId: string,
  method: string,
  reason: string,
  template: AnalysisTemplate,
): AssessmentDimension {
  return {
    id,
    label,
    status: "insufficient",
    score: null,
    confidence: null,
    methodId,
    method,
    inputs: [],
    reason,
    relevance: template.relevance[id],
  };
}

const COMPETITION_METHOD =
  "100 × (1 − density ÷ saturation reference). Density counts direct competitors per km² inside the radius the listing fully covers, or 3 km when the listing is not capped.";

export function scoreCompetition(direct: MergedGroup, template: AnalysisTemplate): AssessmentDimension {
  if (template.direct.length === 0 || !direct.group.retrieved) {
    return insufficient(
      "competition",
      "Competition",
      "competition.density.v1",
      COMPETITION_METHOD,
      template.direct.length === 0
        ? "No competitor category is defined for this business type."
        : "Competitor listings could not be retrieved.",
      template,
    );
  }

  const { completeWithinMeters, capped } = direct.group;
  const radius =
    completeWithinMeters !== null
      ? Math.max(MIN_DENSITY_RADIUS_M, Math.min(completeWithinMeters, COMPETITION_RADIUS_M))
      : COMPETITION_RADIUS_M;
  const within = countWithin(direct, radius);
  if (within.atLeast) {
    return insufficient(
      "competition",
      "Competition",
      "competition.density.v1",
      COMPETITION_METHOD,
      "The listing reached its result limit inside the radius used for density, so the count is a minimum and is not scored.",
      template,
    );
  }
  const { count } = within;
  const areaKm2 = Math.PI * (radius / 1_000) ** 2;
  const density = count / areaKm2;
  const confidence: Confidence = count < 3 ? "low" : capped ? "medium" : "high";

  return {
    id: "competition",
    label: "Competition",
    status: "estimated",
    score: Math.round(100 * (1 - Math.min(1, density / template.saturationPerKm2))),
    confidence,
    methodId: "competition.density.v1",
    method: COMPETITION_METHOD,
    inputs: [
      `${count} ${direct.group.label.toLowerCase()} listed within ${formatDistance(radius)}${capped ? " (listing capped, more exist)" : ""}`,
      `About ${round(density, 1)} per km²`,
      `Saturation reference: ${template.saturationPerKm2} per km²`,
    ],
    reason: null,
    relevance: template.relevance.competition,
  };
}

const ACCESSIBILITY_METHOD =
  "Each travel mode scores how much area a 10-minute trip reaches compared with an unobstructed circle at a typical speed. Modes are weighted for the business type, then combined with transit stops within a 10-minute walk.";

export function transitCount(
  transit: MergedGroup,
  walkGeometry: AreaGeometry | null,
): { count: number; withinWalk: boolean; atLeast: boolean } | null {
  if (!transit.group.retrieved) return null;
  if (walkGeometry) {
    const { completeWithinMeters } = transit.group;
    return {
      count: transit.places.filter((place) => geometryContains(walkGeometry, place)).length,
      withinWalk: true,
      atLeast: completeWithinMeters !== null && completeWithinMeters < TRANSIT_FALLBACK_RADIUS_M,
    };
  }
  const { count, atLeast } = countWithin(transit, TRANSIT_FALLBACK_RADIUS_M);
  return { count, withinWalk: false, atLeast };
}

export function scoreAccessibility(
  travel: TravelArea[],
  transit: ReturnType<typeof transitCount>,
  template: AnalysisTemplate,
): AssessmentDimension {
  if (travel.length === 0) {
    return insufficient(
      "accessibility",
      "Accessibility",
      "accessibility.reach.v1",
      ACCESSIBILITY_METHOD,
      "No 10-minute travel area was computed for this site.",
      template,
    );
  }

  const weighted = travel.map((area) => ({
    area,
    weight: template.travelWeights[area.profile] ?? DEFAULT_TRAVEL_WEIGHT,
  }));
  const totalWeight = weighted.reduce((sum, item) => sum + item.weight, 0);
  const travelScore = weighted.reduce((sum, item) => sum + item.weight * item.area.score, 0) / totalWeight;
  const transitScore = transit ? 100 * Math.min(1, transit.count / TRANSIT_TARGET) : null;
  const score =
    transitScore === null
      ? travelScore
      : (1 - TRANSIT_SHARE) * travelScore + TRANSIT_SHARE * transitScore;

  const inputs = travel.map(
    (area) =>
      `${area.minutes}-minute ${profileNoun(area.profile)} reaches ${area.areaKm2} km² (${Math.round(area.reachRatio * 100)}% of an open circle)`,
  );
  inputs.push(
    transit
      ? `${transit.atLeast ? "At least " : ""}${transit.count} transit stops ${transit.withinWalk ? "within a 10-minute walk" : `within ${formatDistance(TRANSIT_FALLBACK_RADIUS_M)}`}`
      : "Transit stops could not be retrieved, so they are not counted",
  );

  return {
    id: "accessibility",
    label: "Accessibility",
    status: "estimated",
    score: Math.round(score),
    confidence: transit && travel.length > 1 ? "medium" : "low",
    methodId: "accessibility.reach.v1",
    method: ACCESSIBILITY_METHOD,
    inputs,
    reason: null,
    relevance: template.relevance.accessibility,
  };
}

const AMENITIES_METHOD =
  "For each place type that brings customers, the count within 1 km is compared with a target for the business. Scores are the weighted share of targets met.";

export function scoreAmenities(
  demand: { merged: MergedGroup; target: number; weight: number }[],
  template: AnalysisTemplate,
): AssessmentDimension {
  const retrieved = demand.filter((item) => item.merged.group.retrieved);
  if (retrieved.length === 0) {
    return insufficient(
      "amenities",
      "Nearby amenities",
      "amenities.targets.v1",
      AMENITIES_METHOD,
      "Nearby places that bring customers could not be retrieved.",
      template,
    );
  }

  const counted = retrieved.map((item) => ({ ...item, ...countWithin(item.merged, DEMAND_RADIUS_M) }));
  const totalWeight = counted.reduce((sum, item) => sum + item.weight, 0);
  const share =
    counted.reduce((sum, item) => sum + item.weight * Math.min(1, item.count / item.target), 0) / totalWeight;
  const allZero = counted.every((item) => item.count === 0);

  return {
    id: "amenities",
    label: "Nearby amenities",
    status: "estimated",
    score: Math.round(100 * share),
    confidence: allZero || retrieved.length < demand.length ? "low" : "medium",
    methodId: "amenities.targets.v1",
    method: AMENITIES_METHOD,
    inputs: counted.map(
      (item) =>
        `${item.atLeast ? "At least " : ""}${item.count} ${item.merged.group.label.toLowerCase()} within 1 km (target ${item.target})`,
    ),
    reason: null,
    relevance: template.relevance.amenities,
  };
}

export function peopleDimension(template: AnalysisTemplate) {
  return insufficient(
    "people",
    "People and demographics",
    "people.none.v1",
    "Needs population, household, income, and age data for the area people can reach.",
    "No population or household dataset is connected for this area yet. City-wide figures are not counted as people inside the catchment.",
    template,
  );
}

export function marketDimension(template: AnalysisTemplate) {
  return insufficient(
    "market",
    "Market opportunity",
    "market.none.v1",
    "Needs demand evidence such as residents, workers, or spending near the site.",
    "Market opportunity needs population or spending data that is not connected yet. Competitor and amenity counts alone cannot measure demand.",
    template,
  );
}

type FindingsInput = {
  template: AnalysisTemplate;
  direct: MergedGroup;
  competition: AssessmentDimension;
  amenities: AssessmentDimension;
  demand: { merged: MergedGroup; target: number; weight: number }[];
  travel: TravelArea[];
  transit: ReturnType<typeof transitCount>;
  failedLabels: string[];
  /** Omitted for an older assessment that did not record how customers buy. */
  purchase?: PurchaseChannel | null;
};

/** Rule-based readings of the metrics. These are interpretations, not measurements. */
export function deriveFindings(input: FindingsInput): AssessmentFinding[] {
  const findings: AssessmentFinding[] = [];
  const add = (kind: AssessmentFinding["kind"], text: string) =>
    findings.push({ kind, text, basis: "interpretation" });
  const { template, direct, competition, amenities, demand, travel, transit } = input;

  if (direct.group.retrieved) {
    const nearest = direct.places[0];
    if (direct.group.capped && direct.group.completeWithinMeters !== null) {
      const reach = direct.group.completeWithinMeters;
      add(
        "risk",
        `${countWithin(direct, reach).count} ${template.plural} are listed within ${formatDistance(reach)}, and the listing stops there. The real number nearby is higher than shown.`,
      );
    }
    if (competition.score !== null && competition.score <= 30 && direct.places.length >= 3) {
      add("risk", `Competition is dense for ${template.plural}. Expect to compete on positioning, not just location.`);
    } else if (
      competition.score !== null &&
      competition.score >= 70 &&
      direct.places.length >= 3 &&
      !direct.group.capped
    ) {
      add("strength", `Competition is light for ${template.plural} compared with the saturation reference.`);
    }
    if (!direct.group.capped && direct.places.every((place) => place.distanceMeters > COMPETITION_RADIUS_M)) {
      add(
        "gap",
        `No ${template.plural} are listed within 3 km. That can mean an untested market or missing listings, so check on the ground.`,
      );
    }
    if (nearest && nearest.distanceMeters < 100) {
      add("risk", `The nearest competitor, ${nearest.name}, is ${formatDistance(nearest.distanceMeters)} away.`);
    }
  }

  const purchase = input.purchase;
  if (purchase === null) {
    add(
      "gap",
      "How customers will buy was not stated, so walking reach is not treated as a reason to accept or reject the site.",
    );
  }
  const walkIn = purchase === undefined || purchase === "walk_in" || purchase === "mixed";
  const delivered = purchase === "delivery" || purchase === "mixed";
  const online = purchase === "online";
  const walk = travel.find((area) => area.profile === "walking");
  const drive = travel.find((area) => area.profile === "driving");
  if (online) {
    add(
      "gap",
      "This business expects online orders. A walking area and nearby footfall are not treated as the demand test. Shipping access and operating cost were not measured.",
    );
  }
  if (walkIn && walk && walk.score < 40) {
    add("risk", "A 10-minute walk covers a small area here, so walk-in customers come from a tight radius.");
  } else if (walkIn && walk && walk.score >= 80) {
    add("strength", "A 10-minute walk reaches a wide area, which helps walk-in trade.");
  }
  if (delivered && drive && drive.score < 40) {
    add("risk", "A 10-minute drive covers a small area here, so delivery and service orders have a tight reach.");
  } else if (delivered && drive && drive.score >= 80) {
    add("strength", "A 10-minute drive reaches a wide area, which helps delivery and service orders.");
  }
  if (walkIn && transit && transit.count === 0) {
    add(
      "risk",
      transit.withinWalk
        ? "No transit stops are listed within a 10-minute walk."
        : `No transit stops are listed within ${formatDistance(TRANSIT_FALLBACK_RADIUS_M)}.`,
    );
  }

  if (amenities.score !== null && amenities.score >= 70) {
    const met = demand
      .filter((item) => countWithin(item.merged, DEMAND_RADIUS_M).count >= item.target)
      .map((item) => item.merged.group.label.toLowerCase());
    if (met.length > 0) {
      add(
        "strength",
        `Listed ${listFormat.format(met)} within 1 km meet the targets for this business. That shows what is nearby, not measured customer demand.`,
      );
    }
  }
  for (const item of demand) {
    if (item.merged.group.retrieved && countWithin(item.merged, DEMAND_RADIUS_M).count === 0) {
      add("gap", `No ${item.merged.group.label.toLowerCase()} are listed within 1 km.`);
    }
  }

  for (const label of input.failedLabels) {
    add("gap", `${label} could not be retrieved, so that part is not scored.`);
  }
  add(
    "gap",
    "Population, households, income, and age are not measured yet. Check local census figures and visit at different times of day.",
  );
  return findings;
}

export type AssessmentInput = {
  template: AnalysisTemplate;
  site: SiteAssessment["site"];
  computedAt: string;
  direct: GroupInput;
  indirect: GroupInput[];
  demand: GroupInput[];
  transit: GroupInput;
  isochrones: { profile: IsochroneProfile; geometry: AreaGeometry | null }[];
  poiSource: Omit<AssessmentSource, "retrievedAt">;
  travelSource: Omit<AssessmentSource, "retrievedAt">;
  purchase?: PurchaseChannel | null;
};

export function buildAssessment(input: AssessmentInput): SiteAssessment {
  const { template } = input;
  const poiId = input.poiSource.id;
  const direct = mergeGroup(input.direct, poiId);
  const indirect = input.indirect.map((group) => mergeGroup(group, poiId));
  const transitGroup = mergeGroup(input.transit, poiId);
  const demand = input.demand.map((group, index) => ({
    merged: mergeGroup(group, poiId),
    target: template.demand[index]?.target ?? 1,
    weight: template.demand[index]?.weight ?? 1,
  }));

  const travel = input.isochrones.flatMap(({ profile, geometry }) =>
    geometry ? [travelArea(profile, TRAVEL_MINUTES, geometry, input.travelSource.id)] : [],
  );
  const walkGeometry = input.isochrones.find((item) => item.profile === "walking")?.geometry ?? null;
  const transit = transitCount(transitGroup, walkGeometry);

  const competition = scoreCompetition(direct, template);
  const accessibility = scoreAccessibility(travel, transit, template);
  const amenities = scoreAmenities(demand, template);

  const failedLabels = [
    direct,
    ...indirect,
    transitGroup,
    ...demand.map((item) => item.merged),
  ]
    .filter((merged) => merged.group.categoryIds.length > 0 && !merged.group.retrieved)
    .map((merged) => merged.group.label);
  for (const { profile, geometry } of input.isochrones) {
    if (!geometry) failedLabels.push(`The 10-minute ${profileNoun(profile)} area`);
  }

  const sources: AssessmentSource[] = [{ ...input.poiSource, retrievedAt: input.computedAt }];
  if (travel.length > 0) sources.push({ ...input.travelSource, retrievedAt: input.computedAt });

  return {
    methodologyVersion: METHODOLOGY_VERSION,
    templateRevision: template.revision ?? ASSESSMENT_TEMPLATE_REVISION,
    templateId: template.id,
    templateLabel: template.label,
    site: input.site,
    computedAt: input.computedAt,
    dimensions: [competition, accessibility, amenities, peopleDimension(template), marketDimension(template)],
    direct: direct.group,
    indirect: indirect.map((merged) => merged.group),
    demand: demand.map((item) => item.merged.group),
    transit: transitGroup.group,
    transitWithinWalk: transit?.withinWalk ? transit.count : null,
    travel,
    findings: deriveFindings({
      template,
      direct,
      competition,
      amenities,
      demand,
      travel,
      transit,
      failedLabels,
      purchase: input.purchase,
    }),
    sources,
  };
}

const listFormat = new Intl.ListFormat("en", { style: "long", type: "conjunction" });

function profileNoun(profile: IsochroneProfile) {
  return profile === "walking" ? "walk" : profile === "driving" ? "drive" : "bike ride";
}

function round(value: number, digits: number) {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}
