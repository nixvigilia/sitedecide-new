import { describe, expect, it } from "vitest";

import { geometryAreaKm2, geometryContains, type AreaGeometry } from "@/lib/assessment/geometry";
import {
  buildAssessment,
  mergeGroup,
  scoreCompetition,
  travelArea,
  type AssessmentInput,
  type GroupInput,
  type RawPlace,
} from "@/lib/assessment/methodology";
import { siteAssessmentSchema } from "@/lib/assessment/schema";
import { getAnalysisTemplate } from "@/lib/assessment/templates";

const site = { label: "Test site", latitude: 14.55, longitude: 121.05 };
const cafe = getAnalysisTemplate("cafe");

function places(distances: number[], prefix = "Place"): RawPlace[] {
  return distances.map((distanceMeters, index) => ({
    name: `${prefix} ${index}`,
    latitude: site.latitude + index * 0.0001,
    longitude: site.longitude,
    distanceMeters,
  }));
}

function group(role: GroupInput["role"], results: GroupInput["results"], key: string = role): GroupInput {
  return { key, label: key, role, categoryIds: results.map((_, index) => `${key}-${index}`), results };
}

/** Square of side `km` centred on the site. */
function square(km: number): AreaGeometry {
  const dLat = km / 2 / 111.2;
  const dLng = km / 2 / (111.2 * Math.cos((site.latitude * Math.PI) / 180));
  return {
    type: "Polygon",
    coordinates: [
      [
        [site.longitude - dLng, site.latitude - dLat],
        [site.longitude + dLng, site.latitude - dLat],
        [site.longitude + dLng, site.latitude + dLat],
        [site.longitude - dLng, site.latitude + dLat],
        [site.longitude - dLng, site.latitude - dLat],
      ],
    ],
  };
}

describe("geometry", () => {
  it("measures a 1 km square as about 1 km²", () => {
    expect(geometryAreaKm2(square(1))).toBeCloseTo(1, 1);
  });

  it("detects points inside and outside a polygon", () => {
    expect(geometryContains(square(1), site)).toBe(true);
    expect(geometryContains(square(1), { latitude: site.latitude + 0.05, longitude: site.longitude })).toBe(false);
  });
});

describe("mergeGroup", () => {
  it("marks bands beyond the capped reach as lower bounds", () => {
    const merged = mergeGroup(group("direct", [{ places: places([50, 120, 240]), capped: true }]), "poi");
    expect(merged.group.completeWithinMeters).toBe(240);
    expect(merged.group.bands).toEqual([
      { radiusMeters: 500, count: 3, atLeast: true },
      { radiusMeters: 1000, count: 3, atLeast: true },
      { radiusMeters: 3000, count: 3, atLeast: true },
    ]);
  });

  it("deduplicates the same place returned by two categories", () => {
    const shared = places([80]);
    const merged = mergeGroup(
      group("direct", [
        { places: shared, capped: false },
        { places: shared, capped: false },
      ]),
      "poi",
    );
    expect(merged.group.returned).toBe(1);
    expect(merged.group.completeWithinMeters).toBeNull();
  });

  it("reports a group as not retrieved when every request failed", () => {
    expect(mergeGroup(group("direct", [null]), "poi").group.retrieved).toBe(false);
  });
});

describe("scoreCompetition", () => {
  it("scores an uncapped light listing high", () => {
    const merged = mergeGroup(group("direct", [{ places: places([400, 900, 2500]), capped: false }]), "poi");
    const dimension = scoreCompetition(merged, cafe);
    expect(dimension.status).toBe("estimated");
    expect(dimension.score).toBeGreaterThanOrEqual(95);
    expect(dimension.confidence).toBe("high");
  });

  it("scores a capped dense listing low with medium confidence", () => {
    const dense = places(Array.from({ length: 25 }, (_, index) => 10 + index * 9));
    const merged = mergeGroup(group("direct", [{ places: dense, capped: true }]), "poi");
    const dimension = scoreCompetition(merged, cafe);
    expect(dimension.score).toBe(0);
    expect(dimension.confidence).toBe("medium");
  });

  it("does not score a capped listing that is incomplete inside the density radius", () => {
    const dense = places(Array.from({ length: 25 }, () => 40));
    const merged = mergeGroup(group("direct", [{ places: dense, capped: true }]), "poi");
    const dimension = scoreCompetition(merged, cafe);
    expect(dimension.status).toBe("insufficient");
    expect(dimension.score).toBeNull();
    expect(dimension.reason).toMatch(/minimum/);
  });

  it("is insufficient when competitor listings failed", () => {
    const dimension = scoreCompetition(mergeGroup(group("direct", [null]), "poi"), cafe);
    expect(dimension.status).toBe("insufficient");
    expect(dimension.score).toBeNull();
  });
});

describe("travelArea", () => {
  it("compares the reachable area with an open circle", () => {
    const area = travelArea("walking", 10, square(1), "iso");
    expect(area.referenceAreaKm2).toBeCloseTo(2.01, 1);
    expect(area.reachRatio).toBeCloseTo(0.5, 1);
    expect(area.score).toBeGreaterThan(75);
  });
});

function input(overrides: Partial<AssessmentInput> = {}): AssessmentInput {
  return {
    template: cafe,
    site,
    computedAt: "2026-11-04T00:00:00.000Z",
    direct: group("direct", [{ places: places([60, 300]), capped: false }]),
    indirect: [group("indirect", [{ places: places([200]), capped: false }])],
    demand: cafe.demand.map((generator) =>
      group("demand", [{ places: places([100, 200, 300]), capped: false }], generator.id),
    ),
    transit: group("transit", [{ places: places([90]), capped: false }]),
    isochrones: [
      { profile: "walking", geometry: square(1) },
      { profile: "driving", geometry: null },
    ],
    poiSource: { id: "poi", provider: "Test POI", url: "https://example.com", coverage: "c", limitation: "l" },
    travelSource: { id: "iso", provider: "Test iso", url: "https://example.com", coverage: "c", limitation: "l" },
    ...overrides,
  };
}

describe("buildAssessment", () => {
  it("produces a valid assessment with people and market insufficient and no overall score", () => {
    const assessment = buildAssessment(input());
    expect(siteAssessmentSchema.parse(assessment)).toBeTruthy();
    const byId = Object.fromEntries(assessment.dimensions.map((dimension) => [dimension.id, dimension]));
    expect(byId.people.status).toBe("insufficient");
    expect(byId.market.status).toBe("insufficient");
    expect(byId.people.score).toBeNull();
    expect(byId.accessibility.status).toBe("estimated");
    expect(assessment).not.toHaveProperty("overall");
    expect(assessment.travel.map((area) => area.profile)).toEqual(["walking"]);
    expect(assessment.transitWithinWalk).toBe(1);
  });

  it("flags a failed travel area as a gap and drops its source when nothing was computed", () => {
    const assessment = buildAssessment(input({ isochrones: [{ profile: "driving", geometry: null }] }));
    expect(assessment.findings.some((finding) => finding.text.includes("drive area"))).toBe(true);
    expect(assessment.dimensions.find((dimension) => dimension.id === "accessibility")?.status).toBe(
      "insufficient",
    );
    expect(assessment.sources.map((source) => source.id)).toEqual(["poi"]);
  });

  it("does not call capped competition light", () => {
    const capped = places(Array.from({ length: 25 }, (_, index) => 100 + index * 70));
    const assessment = buildAssessment(input({ direct: group("direct", [{ places: capped, capped: true }]) }));
    expect(assessment.findings.some((finding) => finding.text.startsWith("Competition is light"))).toBe(false);
    expect(assessment.findings.some((finding) => finding.text.includes("The real number nearby is higher"))).toBe(
      true,
    );
  });

  it("keeps the light competition strength for an uncapped listing", () => {
    const assessment = buildAssessment(
      input({ direct: group("direct", [{ places: places([400, 900, 2500]), capped: false }]) }),
    );
    expect(assessment.findings.some((finding) => finding.text.startsWith("Competition is light"))).toBe(true);
  });

  it("only ever labels findings as interpretation", () => {
    const assessment = buildAssessment(input());
    expect(assessment.findings.every((finding) => finding.basis === "interpretation")).toBe(true);
  });
});
