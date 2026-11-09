import { describe, expect, it } from "vitest";

import {
  classifyPublishedEvidence,
  demographicsLookupFailed,
  excerptAround,
  figureAppearsIn,
  findDemographicContradictions,
  parseDemographicsResearch,
  type ResearchFinding,
  type ResearchSource,
} from "@/lib/ai/schemas/research-finding";

describe("demographicsLookupFailed", () => {
  it("treats an unfinished lookup as a failure and an empty finished lookup as no confirmed figures", () => {
    expect(
      demographicsLookupFailed({
        findings: [],
        gaps: ["The demographics lookup did not finish for this target location."],
      }),
    ).toBe(true);
    expect(demographicsLookupFailed({ findings: [], gaps: ["population: no HTML page stated it."] })).toBe(false);
    expect(demographicsLookupFailed({ findings: [{}], gaps: ["The demographics lookup did not finish"] })).toBe(false);
  });
});

describe("figureAppearsIn", () => {
  it("matches grouped and plain digits", () => {
    expect(figureAppearsIn("imus had 496,794 residents", 496794)).toBe(true);
    expect(figureAppearsIn("imus had 496 794 residents", 496794)).toBe(true);
    expect(figureAppearsIn("imus had 496794 residents", 496794)).toBe(true);
  });

  it("does not match a figure inside a longer number", () => {
    expect(figureAppearsIn("total 1496794", 496794)).toBe(false);
    expect(figureAppearsIn("total 496,795", 496794)).toBe(false);
  });
});

describe("excerptAround", () => {
  it("keeps the text around the figure", () => {
    expect(excerptAround("intro text. imus had 496,794 residents in 2020.", 496794, 10)).toContain("496,794");
  });
});

describe("classifyPublishedEvidence", () => {
  it("treats an official census page as measured and a population model as modeled", () => {
    expect(
      classifyPublishedEvidence({
        government: true,
        hostname: "psa.gov.ph",
        pageText: "Imus had 496,794 people in 2020.",
        statedAsEstimate: false,
      }),
    ).toBe("measured");
    expect(
      classifyPublishedEvidence({
        government: false,
        hostname: "www.worldpop.org",
        pageText: "Modelled population",
        statedAsEstimate: false,
      }),
    ).toBe("modeled");
  });

  it("does not treat every government host as a statistical publication", () => {
    expect(
      classifyPublishedEvidence({
        government: true,
        hostname: "dpwh.gov.ph",
        pageText: "The agency announced a road project.",
        statedAsEstimate: false,
      }),
    ).toBe("researched");
    expect(
      classifyPublishedEvidence({
        government: true,
        hostname: "quezoncity.gov.ph",
        pageText: "2020 Census of Population and Housing for Quezon City.",
        statedAsEstimate: false,
      }),
    ).toBe("measured");
    expect(
      classifyPublishedEvidence({
        government: false,
        hostname: "philatlas.com",
        pageText: "Imus, 2020 Census of Population and Housing.",
        statedAsEstimate: false,
      }),
    ).toBe("researched");
  });
});

function finding(overrides: Partial<ResearchFinding> & Pick<ResearchFinding, "id" | "category" | "value" | "unit">): ResearchFinding {
  return {
    finding: "A published figure.",
    geography: { name: "Imus", level: "city" },
    evidence: "measured",
    confidence: "high",
    limitations: [],
    sourceIds: ["src-1"],
    ...overrides,
  };
}

describe("findDemographicContradictions", () => {
  const sources: ResearchSource[] = [
    {
      id: "src-1",
      publisher: "Philippine Statistics Authority",
      url: "https://psa.gov.ph/imus",
      title: null,
      publishedAt: null,
      referenceYear: 2020,
      retrievedAt: "2026-11-06T00:00:00Z",
      excerpt: "census",
    },
    {
      id: "src-2",
      publisher: "Philippine Statistics Authority",
      url: "https://psa.gov.ph/density",
      title: null,
      publishedAt: null,
      referenceYear: 2020,
      retrievedAt: "2026-11-06T00:00:00Z",
      excerpt: "density",
    },
  ];

  it("does not treat a count, a share, growth, and density as one conflict", () => {
    const contradictions = findDemographicContradictions(
      [
        finding({ id: "a", category: "population", indicator: "population_count", value: 496794, unit: "residents", populationDefinition: "residents" }),
        finding({ id: "b", category: "population", indicator: "population_share", value: 2.5, unit: "percent", populationDefinition: "residents", sourceIds: ["src-2"] }),
        finding({ id: "c", category: "population_growth", indicator: "population_growth", value: 1.4, unit: "percent", sourceIds: ["src-2"] }),
        finding({ id: "d", category: "population_density", indicator: "population_density", value: 8000, unit: "residents per km²", sourceIds: ["src-2"] }),
      ],
      sources,
    );
    expect(contradictions).toEqual([]);
  });

  it("still reports two population counts for the same place and year", () => {
    const contradictions = findDemographicContradictions(
      [
        finding({ id: "a", category: "population", indicator: "population_count", value: 496794, unit: "residents", populationDefinition: "residents" }),
        finding({
          id: "b",
          category: "population",
          indicator: "population_count",
          value: 500000,
          unit: "residents",
          populationDefinition: "residents",
          sourceIds: ["src-2"],
        }),
      ],
      sources,
    );
    expect(contradictions).toHaveLength(1);
    expect(contradictions[0]).toMatch(/same publisher/);
  });

  it("does not compare residents with household population", () => {
    const contradictions = findDemographicContradictions(
      [
        finding({ id: "a", category: "population", value: 496794, unit: "residents", populationDefinition: "residents" }),
        finding({
          id: "b",
          category: "population",
          value: 120000,
          unit: "residents",
          populationDefinition: "household population",
          sourceIds: ["src-2"],
        }),
      ],
      sources,
    );
    expect(contradictions).toEqual([]);
  });
});

describe("parseDemographicsResearch", () => {
  it("rejects a catchment-level geography", () => {
    expect(
      parseDemographicsResearch({
        version: "x",
        site: { label: "Site", latitude: 0, longitude: 0 },
        businessCategoryId: null,
        adminLabel: null,
        retrievedAt: "2026-11-05T00:00:00Z",
        findings: [
          {
            id: "f",
            category: "population",
            finding: "x",
            value: 1,
            unit: null,
            geography: { name: "Walk area", level: "site" },
            evidence: "researched",
            confidence: "low",
            limitations: [],
            sourceIds: ["s"],
          },
        ],
        contradictions: [],
        gaps: [],
        sources: [],
      }),
    ).toBeNull();
  });
});
