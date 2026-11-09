import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { AssessmentView } from "@/components/assessment/assessment-view";

import { buildAssessment, type AssessmentInput, type RawPlace } from "@/lib/assessment/methodology";
import { competitionCaveat } from "@/lib/assessment/report";
import { evaluateSuitability } from "@/lib/assessment/suitability";
import { getAnalysisTemplate } from "@/lib/assessment/templates";
import type { MarketOpportunityResearch } from "@/lib/ai/schemas/market-opportunity";
import type { SiteContext } from "@/lib/site-context/schema";

const site = { label: "357 Emilio Aguinaldo Hwy, Imus City", latitude: 14.39, longitude: 120.93 };
const hotel = getAnalysisTemplate("hotel");

function places(distances: number[]): RawPlace[] {
  return distances.map((distanceMeters, index) => ({
    name: `Place ${index}`,
    latitude: site.latitude,
    longitude: site.longitude,
    distanceMeters,
  }));
}

function input(template = hotel): AssessmentInput {
  return {
    template,
    site,
    computedAt: "2026-11-06T00:00:00.000Z",
    direct: {
      key: "direct",
      label: template.direct[0]?.label ?? "Competitors",
      role: "direct",
      categoryIds: template.direct.map((category) => category.id),
      results: [{ places: places([200, 800, 2000]), capped: true }],
    },
    indirect: template.indirect.map((category) => ({
      key: category.id,
      label: category.label,
      role: "indirect" as const,
      categoryIds: [category.id],
      results: [{ places: places([600]), capped: false }],
    })),
    demand: template.demand.map((generator) => ({
      key: generator.id,
      label: generator.label,
      role: "demand" as const,
      categoryIds: [generator.id],
      results: [{ places: places([400]), capped: false }],
    })),
    transit: { key: "transit", label: "Transit", role: "transit", categoryIds: ["bus_stop"], results: [{ places: [], capped: false }] },
    isochrones: [],
    poiSource: { id: "poi", provider: "Mapbox", url: "https://docs.mapbox.com", coverage: "POI", limitation: "Cap 25" },
    travelSource: { id: "iso", provider: "Mapbox", url: "https://docs.mapbox.com", coverage: "Isochrone", limitation: "Typical" },
  };
}

const visitors: MarketOpportunityResearch = {
  version: "2026.11-1",
  outcome: "completed",
  site,
  businessCategoryId: "hotel",
  adminLabel: "Imus",
  retrievedAt: "2026-11-06T00:00:00.000Z",
  findings: [
    {
      id: "market-1",
      category: "visitor_arrivals",
      finding: "Imus recorded visitor arrivals in a cited tourism release.",
      value: null,
      unit: null,
      geography: "Imus",
      period: "2024",
      evidence: "researched",
      confidence: "low",
      limitations: [],
      sourceIds: ["market-src-1"],
    },
  ],
  gaps: [],
  sources: [],
};

describe("evaluateSuitability", () => {
  it("does not treat hotel access or nearby places as a promising verdict", () => {
    const result = evaluateSuitability({
      assessment: buildAssessment(input()),
      demographics: null,
      market: null,
      siteContext: null,
    });
    expect(result.rulesAvailable).toBe(true);
    expect(result.status).toBe("insufficient_evidence");
    expect(result.insufficient.some((item) => /offices, apartments, schools/i.test(item.text + item.why))).toBe(true);
    expect(result.statusReasons.join(" ")).toMatch(/missing/i);
    expect(result.statusLabel).toBe("Not enough evidence yet");
    expect(getAnalysisTemplate("hotel").direct.map((category) => category.id)).toEqual(["hotel"]);
    expect(getAnalysisTemplate("hotel").indirect.map((category) => category.id)).toEqual(["hostel", "motel", "resort"]);
  });

  it("does not turn an area hazard screening into the location brief", () => {
    const siteContext = {
      version: "2026.11-2",
      site,
      countryCode: "PH",
      adminLabel: "Imus",
      retrievedAt: "2026-11-06T00:00:00.000Z",
      templateId: "hotel",
      radiusMeters: 5000,
      transportRadiusMeters: 15000,
      developments: [],
      hazards: [
        {
          id: "flood",
          category: "river_flood",
          label: "River flood",
          classification: "High",
          evidence: "modeled",
          coverage: "Imus",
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
      gaps: [],
      sources: [],
    } satisfies SiteContext;
    const result = evaluateSuitability({
      assessment: buildAssessment(input()),
      demographics: null,
      market: null,
      siteContext,
    });
    expect(result.status).not.toBe("significant_concerns");
    expect(result.statusReasons.join(" ")).not.toMatch(/River flood/);
    expect(result.research.market).toBe("not_performed");
  });

  it("can be promising only when cited hotel demand evidence exists and no serious concern does", () => {
    const result = evaluateSuitability({
      assessment: buildAssessment(input()),
      demographics: null,
      market: visitors,
      siteContext: null,
    });
    expect(result.status === "promising_indicators" || result.status === "mixed_indicators" || result.status === "significant_concerns").toBe(
      true,
    );
    expect(result.positives.some((item) => item.id === "hotel-visitor-evidence")).toBe(true);
  });

  it("reads a café as a brief that still needs demand evidence", () => {
    const result = evaluateSuitability({
      assessment: buildAssessment(input(getAnalysisTemplate("cafe"))),
      demographics: null,
      market: null,
      siteContext: null,
    });
    expect(result.rulesAvailable).toBe(true);
    expect(result.status).toBe("mixed_indicators");
    expect(result.statusLabel).toBe("Potential, but demand is not established");
    expect(result.statusReasons.join(" ")).toMatch(/demand has not yet been established/i);
    expect(result.positives.length).toBeGreaterThan(0);
    expect(result.concerns.some((item) => /cafés/i.test(item.text))).toBe(true);
    expect(result.insufficient.some((item) => /demand for cafés/i.test(item.text))).toBe(true);
    expect(result.recommendations.map((item) => item.text).join(" ")).toMatch(/not been established|not in the available information|not confirmed/i);
    expect(result.statusLabel).not.toMatch(/Promising indicators|Mixed indicators|Good|Fair|Poor/);
    const html = renderToStaticMarkup(
      createElement(AssessmentView, {
        assessment: buildAssessment(input(getAnalysisTemplate("cafe"))),
        variant: "report",
      }),
    );
    expect(html).toContain("Potential, but demand is not established");
    expect(html).toContain("What looks promising");
    expect(html).toContain("What concerns us");
    expect(html).toContain("What we could not establish");
    expect(html).toContain("Limits of this assessment");
    expect(html).not.toMatch(/\/100|Good|Fair|Poor|Promising indicators|Mixed indicators/);
  });

  it("uses the same brief shape for a pharmacy", () => {
    const result = evaluateSuitability({
      assessment: buildAssessment(input(getAnalysisTemplate("pharmacy"))),
      demographics: null,
      market: null,
      siteContext: null,
    });
    expect(result.statusLabel).toBe("Potential, but demand is not established");
    expect(result.recommendations.length).toBeGreaterThan(0);
  });

  it("labels a capped competitor listing as a minimum", () => {
    const assessment = buildAssessment(input());
    expect(competitionCaveat(assessment)).toMatch(/At least/);
    expect(assessment.direct.bands.some((band) => band.atLeast)).toBe(true);
  });
});
