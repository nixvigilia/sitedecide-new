import { describe, expect, it } from "vitest";

import { appendMissingBundledFindings, phRegionalWageFinding } from "@/lib/ph-labor/findings";
import type { ResearchFinding, ResearchSource } from "@/lib/ai/schemas/research-finding";

function population(level: ResearchFinding["geography"]["level"]): ResearchFinding {
  return {
    id: `pop-${level}`,
    category: "population",
    indicator: "population_count",
    finding: "A population figure.",
    value: 1,
    unit: "residents",
    populationDefinition: "residents",
    geography: { name: "Place", level },
    evidence: "measured",
    confidence: "high",
    limitations: [],
    sourceIds: ["src-web"],
  };
}

describe("appendMissingBundledFindings", () => {
  it("keeps a web population figure and still adds family income", () => {
    const income: ResearchFinding = {
      ...population("province"),
      id: "psa-fies-income-2023",
      category: "household_income",
      indicator: "household_income",
      finding: "Families in Cavite had an average annual income of ₱190,500 in the 2023 Family Income and Expenditure Survey.",
      value: 190500,
      unit: "PHP per year",
      populationDefinition: "families",
      sourceIds: ["src-psa-fies"],
      limitations: ["Not customer demand, and not the LGU income class."],
    };
    const research = {
      findings: [population("barangay")],
      sources: [{ id: "src-web", publisher: "Web", url: "https://example.com", title: null, publishedAt: null, referenceYear: 2024, retrievedAt: "t", excerpt: "x" }] as ResearchSource[],
      gaps: ["Published statistics could not be looked up for this session."],
    };
    appendMissingBundledFindings(research, {
      findings: [population("city"), income],
      sources: [
        { id: "src-psa-city-population", publisher: "Philippine Statistics Authority", url: "https://openstat.psa.gov.ph/", title: null, publishedAt: null, referenceYear: 2024, retrievedAt: "t", excerpt: "city" },
        { id: "src-psa-fies", publisher: "Philippine Statistics Authority", url: "https://openstat.psa.gov.ph/", title: null, publishedAt: null, referenceYear: 2023, retrievedAt: "t", excerpt: "income" },
      ],
      gaps: ["Age, poverty, unemployment, daytime population, and household size are not in the bundled PSA tables."],
    });
    expect(research.findings.filter((finding) => finding.category === "population")).toHaveLength(1);
    expect(research.findings.some((finding) => finding.id === "psa-fies-income-2023")).toBe(true);
    expect(research.gaps.some((gap) => gap.includes("could not be looked up"))).toBe(false);
    expect(research.sources.map((source) => source.id)).toEqual(["src-web", "src-psa-fies"]);
  });
});

describe("phRegionalWageFinding", () => {
  it("cites the region and says the figure is not household income", () => {
    const { finding } = phRegionalWageFinding({
      regionName: "Region IV-A",
      basicPay: 18754,
      allowance: 958,
      wageRate: 19711,
      retrievedAt: "2026-11-12T00:00:00.000Z",
    });
    expect(finding.geography).toEqual({ name: "Region IV-A", level: "region" });
    expect(finding.limitations.join(" ")).toMatch(/not household income/i);
    expect(finding.sourceIds).toEqual(["src-psa-ows-region"]);
  });
});
