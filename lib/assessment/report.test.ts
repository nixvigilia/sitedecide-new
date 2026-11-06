import { describe, expect, it } from "vitest";

import { buildAssessment, mergeGroup, type AssessmentInput, type RawPlace } from "@/lib/assessment/methodology";
import {
  amenityStatuses,
  assessmentForAdviser,
  competitionCaveat,
  EVIDENCE_LABEL,
  executiveSummary,
  sourceUsage,
  visibleFindings,
} from "@/lib/assessment/report";
import { parseSiteAssessment, type SiteAssessment } from "@/lib/assessment/schema";
import { getAnalysisTemplate } from "@/lib/assessment/templates";

const site = { label: "Test site", latitude: 14.55, longitude: 121.05 };
const cafe = getAnalysisTemplate("cafe");

function places(distances: number[]): RawPlace[] {
  return distances.map((distanceMeters, index) => ({
    name: `Place ${index}`,
    latitude: site.latitude + index * 0.0001,
    longitude: site.longitude,
    distanceMeters,
  }));
}

const spread = (count: number, step: number) => places(Array.from({ length: count }, (_, i) => 50 + i * step));

function input(overrides: Partial<AssessmentInput> = {}): AssessmentInput {
  return {
    template: cafe,
    site,
    computedAt: "2026-11-04T00:00:00.000Z",
    direct: { key: "direct", label: "Cafés", role: "direct", categoryIds: ["cafe"], results: [{ places: places([60, 300]), capped: false }] },
    indirect: [],
    demand: cafe.demand.map((generator) => ({
      key: generator.id,
      label: generator.label,
      role: "demand" as const,
      categoryIds: [generator.id],
      results: [{ places: places([100, 200, 300]), capped: false }],
    })),
    transit: { key: "transit", label: "Transit", role: "transit", categoryIds: ["bus_stop"], results: [{ places: places([90]), capped: false }] },
    isochrones: [{ profile: "walking", geometry: null }],
    poiSource: { id: "poi", provider: "Test POI", url: "https://example.com/poi", coverage: "c", limitation: "l" },
    travelSource: { id: "iso", provider: "Test iso", url: "https://example.com/iso", coverage: "c", limitation: "l" },
    ...overrides,
  };
}

function cappedDirect(): AssessmentInput["direct"] {
  return { key: "direct", label: "Cafés", role: "direct", categoryIds: ["cafe"], results: [{ places: spread(25, 70), capped: true }] };
}

describe("evidence labels", () => {
  it("shows verified data as observed", () => {
    expect(EVIDENCE_LABEL.verified).toBe("Observed");
  });
});

describe("competition caveat", () => {
  it("marks a capped direct listing provisional with the stored count", () => {
    const assessment = buildAssessment(input({ direct: cappedDirect() }));
    expect(competitionCaveat(assessment)).toBe(
      "At least 25 competitors were listed. Because the listing reached its result limit, additional competitors may exist.",
    );
  });

  it("adds no caveat to an uncapped listing", () => {
    expect(competitionCaveat(buildAssessment(input()))).toBeNull();
  });

  it("hides a light-competition finding stored on an older capped report", () => {
    const assessment = buildAssessment(input({ direct: cappedDirect() }));
    const old: SiteAssessment = {
      ...assessment,
      findings: [
        ...assessment.findings,
        { kind: "strength", text: "Competition is light for cafés compared with the saturation reference.", basis: "interpretation" },
      ],
    };
    expect(visibleFindings(old).some((finding) => finding.text.startsWith("Competition is light"))).toBe(false);
  });
});

describe("amenity statuses", () => {
  it("shows a capped count as a lower bound and still reports the target as met", () => {
    const office = cafe.demand.find((generator) => generator.id === "office")!;
    const assessment = buildAssessment(
      input({
        demand: [{ key: "office", label: "Offices", role: "demand", categoryIds: ["office"], results: [{ places: spread(25, 20), capped: true }] }],
      }),
    );
    const status = amenityStatuses(assessment).find((item) => item.key === "office")!;
    expect(status.count).toBe("≥25");
    expect(status.complete).toBe(false);
    expect(status.target).toBe(office.target);
    expect(status.targetMet).toBe(true);
  });
});

describe("source attribution", () => {
  it("links metrics only to the source whose id they carry", () => {
    const usage = sourceUsage(buildAssessment(input()));
    expect(usage.get("poi")).toContain("Direct competitors: cafés");
    expect(usage.get("poi")?.some((item) => item.includes("area"))).toBe(false);
    expect(usage.has("iso")).toBe(false);
  });

  it("does not invent attribution for an unmatched sourceId", () => {
    const assessment = buildAssessment(input());
    const orphan: SiteAssessment = {
      ...assessment,
      direct: mergeGroup(cappedDirect(), "unknown-source").group,
    };
    const usage = sourceUsage(orphan);
    expect(usage.get("poi")?.some((item) => item.startsWith("Direct competitors"))).toBe(false);
    expect(usage.has("unknown-source")).toBe(false);
  });
});

describe("saved reports", () => {
  it("parses a saved-shaped payload without migration", () => {
    const stored = JSON.parse(JSON.stringify(buildAssessment(input())));
    expect(parseSiteAssessment(stored)).not.toBeNull();
  });

  it("keeps the summary free of scores and catchment claims", () => {
    const summary = executiveSummary(buildAssessment(input())).join(" ");
    expect(summary).toMatch(/café/i);
    expect(summary).not.toMatch(/\bscore\b|\/100|no overall verdict/i);
    expect(summary).not.toMatch(/\bPSA\b|population of|households in/i);
  });

  it("omits scores from the evidence the adviser reads", () => {
    const assessment = buildAssessment(input());
    const evidence = assessmentForAdviser(assessment);
    expect(JSON.stringify(evidence)).not.toMatch(/"score"/);
    expect(evidence.direct.returned).toBe(assessment.direct.returned);
    expect(evidence.travel).toEqual([]);
  });
});
