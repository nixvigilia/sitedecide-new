import type { ResearchFinding } from "@/lib/ai/schemas/research-finding";

const LGU_CLASS = /\b(\d+(?:st|nd|rd|th)\*? class)\b/i;

/** Card title — finer than category so FIES income and expenditure are not all "Household income". */
export function findingMetricLabel(finding: ResearchFinding): string {
  switch (finding.id) {
    case "psa-fies-income-2023":
      return "Average family income";
    case "psa-fies-expenditure-2023":
      return "Average family expenditure";
    case "psa-fies-income-2025":
      return "Average family income (preliminary)";
    case "psa-fies-families-2023":
      return "Families (FIES)";
    case "psa-lgu-income-1":
    case "psa-lgu-income-2":
      return "LGU fiscal income class";
    default:
      break;
  }

  if (finding.category === "lgu_income_class") return "LGU fiscal income class";

  if (finding.indicator === "households") return "Number of families";

  if (finding.category === "household_income") {
    if (finding.unit?.includes("year") && finding.finding.toLowerCase().includes("expenditure")) {
      return "Average family expenditure";
    }
    if (finding.finding.includes("preliminary")) return "Average family income (preliminary)";
    return "Average family income";
  }

  const categoryLabels: Record<ResearchFinding["category"], string> = {
    population: "Population",
    households: "Households",
    household_size: "Household size",
    population_density: "Population density",
    age: "Age distribution",
    gender: "Gender",
    household_income: "Household income",
    poverty: "Poverty",
    employment: "Employment",
    population_growth: "Population growth",
    daytime_population: "Daytime population",
    urbanization: "Residential development",
    lgu_income_class: "LGU fiscal income class",
  };

  return categoryLabels[finding.category];
}

/** Short subtitle for PSA bundled rows (survey, LGU class band, urban/rural). */
export function findingContextLine(finding: ResearchFinding): string | null {
  if (finding.id.startsWith("psa-fies-")) {
    const year = finding.id.includes("2025") ? "FIES 2025P" : "FIES 2023";
    return `${year} · ${finding.geography.name} · families, not barangay households`;
  }
  if (finding.category === "lgu_income_class") {
    const match = finding.finding.match(LGU_CLASS)?.[1];
    if (match) {
      return `${match.replace(/\*$/, "")} · DOF/BLGF via PSGC · local government revenues, not household pay`;
    }
    return "DOF/BLGF via PSGC · local government revenues, not household pay";
  }
  if (finding.category === "population" && finding.geography.level === "barangay") {
    return "2024 Census of Population · whole barangay";
  }
  return null;
}

export function lguClassHeadline(finding: ResearchFinding): string | null {
  if (finding.category !== "lgu_income_class") return null;
  return finding.finding.match(LGU_CLASS)?.[1]?.replace(/\*$/, "") ?? null;
}
