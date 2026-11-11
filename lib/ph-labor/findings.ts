import type { ResearchFinding, ResearchSource } from "@/lib/ai/schemas/research-finding";
import type { PhFamilyIncomeRow } from "@/lib/data/ph-labor";
import { PH_FIES_RELEASE, PH_OWS_RELEASE } from "@/lib/ph-labor/release";

const FAMILY_LIMITS = [
  "Average for families in this province, city, or region, not for the barangay and not for people who can walk to the site.",
  "Not customer demand, and not the LGU income class.",
];

const WAGE_LIMITS = [
  "Average monthly pay of time-rated workers on a full-time basis, not household income or spending.",
  "Not the number of jobs at this site, and not customer demand.",
];

function pesos(value: number) {
  return `₱${value.toLocaleString("en-PH")}`;
}

export function phFamilyIncomeBundle(
  rows: PhFamilyIncomeRow[],
  retrievedAt: string,
): { findings: ResearchFinding[]; sources: ResearchSource[] } | null {
  const confirmed = rows.find((row) => row.year === 2023);
  if (!confirmed) return null;
  const preliminary = rows.find((row) => row.year === 2025 && row.preliminary);
  const level = confirmed.level === "city" ? "city" : confirmed.level;

  const source: ResearchSource = {
    id: "src-psa-fies",
    publisher: PH_FIES_RELEASE.publisher,
    url: PH_FIES_RELEASE.sourceUrl,
    title: `${PH_FIES_RELEASE.title} — ${confirmed.name}`,
    publishedAt: null,
    referenceYear: 2023,
    retrievedAt,
    excerpt: [
      confirmed.name,
      `2023 average annual family income: ${pesos(confirmed.averageIncomePhp)}.`,
      `2023 average annual family expenditure: ${pesos(confirmed.averageExpenditurePhp)}.`,
      `2023 families: ${confirmed.families.toLocaleString("en-PH")}.`,
      "Family Income and Expenditure Survey. Not barangay household income.",
    ].join(" "),
  };

  const findings: ResearchFinding[] = [
    {
      id: "psa-fies-income-2023",
      category: "household_income",
      indicator: "household_income",
      finding: `Families in ${confirmed.name} had an average annual income of ${pesos(confirmed.averageIncomePhp)} in the 2023 Family Income and Expenditure Survey.`,
      value: confirmed.averageIncomePhp,
      unit: "PHP per year",
      populationDefinition: "families",
      geography: { name: confirmed.name, level },
      evidence: "measured",
      confidence: "high",
      limitations: [...FAMILY_LIMITS],
      sourceIds: [source.id],
    },
    {
      id: "psa-fies-expenditure-2023",
      category: "household_income",
      indicator: "household_income",
      finding: `Families in ${confirmed.name} had an average annual expenditure of ${pesos(confirmed.averageExpenditurePhp)} in the 2023 Family Income and Expenditure Survey.`,
      value: confirmed.averageExpenditurePhp,
      unit: "PHP per year",
      populationDefinition: "families",
      geography: { name: confirmed.name, level },
      evidence: "measured",
      confidence: "high",
      limitations: [...FAMILY_LIMITS, "Expenditure is what families spent, not income."],
      sourceIds: [source.id],
    },
    {
      id: "psa-fies-families-2023",
      category: "households",
      indicator: "households",
      finding: `${confirmed.name} had ${confirmed.families.toLocaleString("en-PH")} families in the 2023 Family Income and Expenditure Survey.`,
      value: confirmed.families,
      unit: "families",
      populationDefinition: "families",
      geography: { name: confirmed.name, level },
      evidence: "measured",
      confidence: "high",
      limitations: ["Counts families in the whole province, city, or region, not households inside a walking area."],
      sourceIds: [source.id],
    },
  ];

  if (preliminary) {
    findings.push({
      id: "psa-fies-income-2025",
      category: "household_income",
      indicator: "household_income",
      finding: `Families in ${preliminary.name} had a preliminary average annual income of ${pesos(preliminary.averageIncomePhp)} in 2025.`,
      value: preliminary.averageIncomePhp,
      unit: "PHP per year",
      populationDefinition: "families",
      geography: { name: preliminary.name, level },
      evidence: "measured",
      confidence: "medium",
      limitations: ["2025 figures are preliminary (2025P).", ...FAMILY_LIMITS],
      sourceIds: [source.id],
    });
  }

  return { findings, sources: [source] };
}

export function phRegionalWageFinding(input: {
  regionName: string;
  basicPay: number;
  allowance: number;
  wageRate: number;
  retrievedAt: string;
}): { finding: ResearchFinding; source: ResearchSource } {
  const source: ResearchSource = {
    id: "src-psa-ows-region",
    publisher: PH_OWS_RELEASE.publisher,
    url: PH_OWS_RELEASE.sourceUrl,
    title: `Occupational Wages Survey, August 2024 — ${input.regionName}`,
    publishedAt: "2024-08-01",
    referenceYear: 2024,
    retrievedAt: input.retrievedAt,
    excerpt: [
      input.regionName,
      `Average monthly wage rate: ${pesos(input.wageRate)}.`,
      `Basic pay: ${pesos(input.basicPay)}. Allowance: ${pesos(input.allowance)}.`,
      "Time-rated workers on a full-time basis.",
    ].join(" "),
  };
  return {
    source,
    finding: {
      id: "psa-ows-region-wage",
      category: "employment",
      indicator: "employment",
      finding: `Time-rated full-time workers in ${input.regionName} had an average monthly wage rate of ${pesos(input.wageRate)} in August 2024.`,
      value: input.wageRate,
      unit: "PHP per month",
      populationDefinition: null,
      geography: { name: input.regionName, level: "region" },
      evidence: "measured",
      confidence: "high",
      limitations: ["Covers the whole region, not this city or barangay.", ...WAGE_LIMITS],
      sourceIds: [source.id],
    },
  };
}

export function phIndustryWageFinding(input: {
  label: string;
  wageRate: number;
  retrievedAt: string;
}): { finding: ResearchFinding; source: ResearchSource } {
  const source: ResearchSource = {
    id: "src-psa-ows-industry",
    publisher: PH_OWS_RELEASE.publisher,
    url: PH_OWS_RELEASE.sourceUrl,
    title: `Occupational Wages Survey, August 2024 — ${input.label}`,
    publishedAt: "2024-08-01",
    referenceYear: 2024,
    retrievedAt: input.retrievedAt,
    excerpt: `${input.label}. National average monthly wage rate: ${pesos(input.wageRate)}. Time-rated full-time workers.`,
  };
  return {
    source,
    finding: {
      id: "psa-ows-industry-wage",
      category: "employment",
      indicator: "employment",
      finding: `Across the Philippines, time-rated full-time workers in ${input.label} had an average monthly wage rate of ${pesos(input.wageRate)} in August 2024.`,
      value: input.wageRate,
      unit: "PHP per month",
      populationDefinition: null,
      geography: { name: "Philippines", level: "country" },
      evidence: "measured",
      confidence: "high",
      limitations: ["National industry average, not this region or this site.", ...WAGE_LIMITS],
      sourceIds: [source.id],
    },
  };
}

export function appendMissingBundledFindings<T extends { findings: ResearchFinding[]; sources: ResearchSource[]; gaps: string[] }>(
  research: T,
  seed: { findings: ResearchFinding[]; sources: ResearchSource[]; gaps: string[] },
) {
  const add = seed.findings.filter((finding) => {
    if (finding.category === "population") {
      return !research.findings.some((existing) => existing.category === "population");
    }
    return !research.findings.some((existing) => existing.category === finding.category);
  });
  if (add.length) {
    const sourceIds = new Set(add.flatMap((finding) => finding.sourceIds));
    research.findings.unshift(...add);
    for (const source of seed.sources) {
      if (!sourceIds.has(source.id)) continue;
      if (research.sources.some((existing) => existing.id === source.id)) continue;
      research.sources.push(source);
    }
    research.gaps = research.gaps.filter(
      (gap) => gap !== "Published statistics could not be looked up for this session.",
    );
  }
  for (const gap of seed.gaps) {
    if (research.gaps.some((existing) => existing === gap || existing.includes(gap.slice(0, 40)))) continue;
    research.gaps.push(gap);
  }
}
