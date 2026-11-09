import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { ComparisonCard } from "@/components/assessment/comparison-card";
import { comparePlaces, selectPlacesToCompare, type ComparisonPlace } from "@/lib/assessment/compare";
import { buildAssessment, type AssessmentInput } from "@/lib/assessment/methodology";
import type { SiteAssessment } from "@/lib/assessment/schema";
import type { SuitabilityResult, SuitabilityStatus } from "@/lib/assessment/suitability";
import { getAnalysisTemplate } from "@/lib/assessment/templates";
import type { SiteContext } from "@/lib/site-context/schema";

const cafe = getAnalysisTemplate("cafe");
const restaurant = getAnalysisTemplate("restaurant");

function places(distances: number[]) {
  return distances.map((distanceMeters, index) => ({
    name: `Place ${index}`,
    latitude: 14.55,
    longitude: 121.02,
    distanceMeters,
  }));
}

function assessment(template = cafe, distances: number[] = [400]): SiteAssessment {
  const site = { label: "Test site", latitude: 14.55, longitude: 121.02 };
  const input: AssessmentInput = {
    template,
    site,
    computedAt: "2026-11-06T00:00:00.000Z",
    direct: {
      key: "direct",
      label: template.plural,
      role: "direct",
      categoryIds: template.direct.map((category) => category.id),
      results: template.direct.map(() => ({ places: places(distances), capped: false })),
    },
    indirect: [],
    demand: template.demand.map((generator) => ({
      key: generator.id,
      label: generator.label,
      role: "demand" as const,
      categoryIds: [generator.id],
      results: [{ places: places([300]), capped: false }],
    })),
    transit: {
      key: "transit",
      label: "Transit",
      role: "transit",
      categoryIds: ["bus_stop"],
      results: [{ places: [], capped: false }],
    },
    isochrones: [],
    poiSource: { id: "poi", provider: "Mapbox", url: "https://docs.mapbox.com", coverage: "POI", limitation: "Cap 25" },
    travelSource: { id: "iso", provider: "Mapbox", url: "https://docs.mapbox.com", coverage: "Isochrone", limitation: "Typical" },
  };
  return buildAssessment(input);
}

function withWalk(base: SiteAssessment, areaKm2: number): SiteAssessment {
  return {
    ...base,
    travel: [
      {
        profile: "walking",
        minutes: 10,
        areaKm2,
        referenceAreaKm2: 1,
        reachRatio: 0.4,
        score: 70,
        sourceId: "iso",
      },
    ],
  };
}

function suitability(status: SuitabilityStatus, statusLabel: string, recommendation?: string): SuitabilityResult {
  return {
    ruleVersion: "test",
    businessId: "cafe",
    rulesAvailable: true,
    status,
    statusLabel,
    statusReasons: [],
    positives: [],
    concerns: [],
    insufficient: [],
    validate: [],
    recommendations: recommendation ? [{ id: "visit", text: recommendation, target: "brief" }] : [],
    outdatedAssessment: false,
    research: { demographics: "not_performed", market: "not_performed", siteContext: "not_performed" },
  };
}

function place(partial: {
  id: string;
  name: string;
  assessment: SiteAssessment;
  status: SuitabilityStatus;
  statusLabel: string;
  recommendation?: string;
  latitude?: number;
  siteContext?: SiteContext | null;
}): ComparisonPlace {
  return {
    id: partial.id,
    title: partial.name,
    placeName: partial.name,
    latitude: partial.latitude ?? 14.55,
    longitude: 121.02,
    assessment: partial.assessment,
    suitability: suitability(partial.status, partial.statusLabel, partial.recommendation),
    siteContext: partial.siteContext ?? null,
  };
}

describe("comparePlaces", () => {
  it("names the more workable place and the walking difference, without a score", () => {
    const result = comparePlaces([
      place({
        id: "a",
        name: "Session Road",
        assessment: withWalk(assessment(cafe, [200, 400]), 1.2),
        status: "promising_indicators",
        statusLabel: "Evidence supports a closer look",
        recommendation: "Rent and confirmed demand at Session Road are not in this brief.",
      }),
      place({
        id: "b",
        name: "Near SM",
        assessment: withWalk(assessment(cafe, [100, 200, 300, 400, 500, 700, 900, 1200]), 0.4),
        status: "mixed_indicators",
        statusLabel: "Potential, but needs validation",
      }),
    ]);

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.title).toBe("Session Road versus Near SM, for this café");
    expect(result.headline).toMatch(/Session Road looks more worth considering/);
    expect(result.headline).toMatch(/Demand at Near SM is less well supported/);
    expect(result.differences.some((difference) => difference.topic === "People who can walk here")).toBe(true);
    expect(result.differences.some((difference) => /Within 1 km/.test(difference.text))).toBe(true);
    expect(result.nextStep).toMatch(/Rent and confirmed demand at Session Road/);
    expect(JSON.stringify(result)).not.toMatch(/score|reachRatio/i);
    const html = renderToStaticMarkup(createElement(ComparisonCard, { comparison: result }));
    expect(html).toContain("Session Road versus Near SM, for this café");
    expect(html).toContain("People who can walk here");
    expect(html).not.toMatch(/score/i);
  });

  it("refuses a different business", () => {
    const result = comparePlaces([
      place({
        id: "a",
        name: "Session Road",
        assessment: assessment(cafe),
        status: "mixed_indicators",
        statusLabel: "Potential, but needs validation",
      }),
      place({
        id: "b",
        name: "Market",
        assessment: assessment(restaurant),
        status: "mixed_indicators",
        statusLabel: "Potential, but needs validation",
      }),
    ]);
    expect(result).toEqual({
      ok: false,
      message: "These are different businesses. Compare places for the same business.",
    });
  });

  it("says the briefs are close when the measured facts match", () => {
    const shared = assessment(cafe, [400]);
    const result = comparePlaces([
      place({
        id: "a",
        name: "Session Road",
        assessment: shared,
        status: "mixed_indicators",
        statusLabel: "Potential, but needs validation",
      }),
      place({
        id: "b",
        name: "Near SM",
        assessment: shared,
        status: "mixed_indicators",
        statusLabel: "Potential, but needs validation",
      }),
    ]);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.headline).toMatch(/look similar/);
    expect(result.differences[0]?.topic).toBe("What the briefs show");
  });

  it("mentions a serious area hazard that the other place does not have", () => {
    const flood = {
      hazards: [
        {
          id: "flood",
          category: "river_flood",
          label: "River flood",
          classification: "High",
          evidence: "modeled",
          coverage: "Baguio",
          resolution: "Admin area",
          datasetVersion: null,
          publishedAt: null,
          retrievedAt: "2026-11-06T00:00:00.000Z",
          limitation: "Not the address.",
          businessNote: "Check the local flood map.",
          incidents: [],
          sourceIds: ["thinkhazard"],
        },
      ],
    } as unknown as SiteContext;
    const result = comparePlaces([
      place({
        id: "a",
        name: "Session Road",
        assessment: assessment(),
        status: "significant_concerns",
        statusLabel: "Serious risks to check first",
        siteContext: flood,
      }),
      place({
        id: "b",
        name: "Near SM",
        assessment: assessment(),
        status: "mixed_indicators",
        statusLabel: "Potential, but needs validation",
      }),
    ]);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.headline).toMatch(/Near SM looks more workable/);
    expect(result.differences.some((difference) => difference.topic === "River flood")).toBe(true);
  });
});

describe("selectPlacesToCompare", () => {
  it("keeps the locked site and fills with the newest matches for that business", () => {
    const rows = [
      { id: "new", templateId: "cafe", latitude: 14.6, longitude: 121.0 },
      { id: "mid", templateId: "cafe", latitude: 14.7, longitude: 121.1 },
      { id: "other", templateId: "restaurant", latitude: 14.55, longitude: 121.02 },
      { id: "locked", templateId: "cafe", latitude: 14.55, longitude: 121.02 },
    ];
    expect(
      selectPlacesToCompare(rows, { templateId: "cafe", locked: { latitude: 14.55, longitude: 121.02 } }).map(
        (row) => row.id,
      ),
    ).toEqual(["locked", "new", "mid"]);
  });
});
