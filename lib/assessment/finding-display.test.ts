import { describe, expect, it } from "vitest";

import { findingMetricLabel, lguClassHeadline } from "@/lib/assessment/finding-display";
import type { ResearchFinding } from "@/lib/ai/schemas/research-finding";

const base: Omit<ResearchFinding, "id" | "category" | "finding"> = {
  indicator: "household_income",
  value: 100,
  unit: "PHP per year",
  populationDefinition: "families",
  geography: { name: "Quezon City", level: "city" },
  evidence: "measured",
  confidence: "high",
  limitations: [],
  sourceIds: ["src-1"],
};

describe("findingMetricLabel", () => {
  it("labels FIES expenditure separately from income", () => {
    expect(
      findingMetricLabel({
        ...base,
        id: "psa-fies-expenditure-2023",
        category: "household_income",
        finding: "expenditure",
      }),
    ).toBe("Average family expenditure");
    expect(
      findingMetricLabel({
        ...base,
        id: "psa-fies-income-2023",
        category: "household_income",
        finding: "income",
      }),
    ).toBe("Average family income");
  });
});

describe("lguClassHeadline", () => {
  it("pulls the official class label", () => {
    expect(
      lguClassHeadline({
        ...base,
        id: "psa-lgu-income-1",
        category: "lgu_income_class",
        indicator: "lgu_income_class",
        value: null,
        unit: null,
        finding: "Quezon City is a 1st class city under the official LGU income classification (PSGC).",
      }),
    ).toBe("1st class");
  });
});
