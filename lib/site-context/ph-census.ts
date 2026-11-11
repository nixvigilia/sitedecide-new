import type {
  DemographicsResearch,
  ResearchFinding,
  ResearchSource,
} from "@/lib/ai/schemas/research-finding";
import { findPhFamilyIncomeForPlace, findPhIndustryWage, findPhRegionalWage } from "@/lib/data/ph-labor";
import { findPhPlaceContextByBarangayPsgc } from "@/lib/data/ph-geography";
import { resolvePhBarangay } from "@/lib/data/barangay";
import type { AdminArea } from "@/lib/mapbox/search";
import type { Coordinates } from "@/lib/map/schema";
import {
  PH_LGU_INCOME_CLASSIFICATION,
  describePhIncomeClassBracket,
  formatPhIncomeClassLabel,
  type PhLguLevel,
} from "@/lib/ph-geography/income-classification";
import { PH_GEOGRAPHY_RELEASE } from "@/lib/ph-geography/release";
import {
  appendMissingBundledFindings,
  phFamilyIncomeBundle,
  phIndustryWageFinding,
  phRegionalWageFinding,
} from "@/lib/ph-labor/findings";
import { industryKeyForBusiness } from "@/lib/ph-labor/industry";

/** PSA OpenSTAT landing page for the 2024 Census of Population. */
const PSA_OPENSTAT_URL = "https://openstat.psa.gov.ph/";

const BUNDLED_LIMITATIONS = [
  "Covers the whole barangay, not the area people can reach from the site, and not customer demand.",
  "From PSA 2024 Census of Population by barangay (bundled PSGC release). Web tables were not fetched.",
];

const BUNDLED_GAPS = [
  "Age, poverty, unemployment, daytime population, and household size are not in the bundled PSA tables.",
  "Family income and wages cover a province, city, or region, not this barangay or a walking area.",
];

export type PhBarangayDemographics = {
  findings: ResearchFinding[];
  sources: ResearchSource[];
  gaps: string[];
};

/** Published barangay population for a Philippine pin. Does not use HTTP. */
export async function fetchPhBarangayDemographics(
  center: Coordinates,
  admin: AdminArea | null,
  siteLabel?: string,
  retrievedAt = new Date().toISOString(),
  businessCategoryId?: string | null,
): Promise<PhBarangayDemographics | null> {
  const barangay = await resolvePhBarangay(center, admin, siteLabel);
  if (!barangay) return null;

  const referenceYear = 2024;
  const formatted = barangay.population.toLocaleString("en");
  const excerpt = [
    `${barangay.name}, ${barangay.city}, ${barangay.province}`,
    `Total population: ${formatted} residents.`,
    `${referenceYear} Census of Population (barangay level, PSGC).`,
  ].join(" ");

  const source: ResearchSource = {
    id: "src-psa-barangay",
    publisher: "Philippine Statistics Authority",
    url: PSA_OPENSTAT_URL,
    title: `${referenceYear} Census of Population — ${barangay.name}`,
    publishedAt: null,
    referenceYear,
    retrievedAt,
    excerpt,
  };

  const finding: ResearchFinding = {
    id: "psa-population-1",
    category: "population",
    indicator: "population_count",
    finding: `${barangay.name} had ${formatted} residents in the ${referenceYear} Census of Population.`,
    value: barangay.population,
    unit: "residents",
    populationDefinition: "residents",
    geography: { name: barangay.name, level: "barangay" },
    evidence: "measured",
    confidence: "high",
    limitations: [...BUNDLED_LIMITATIONS],
    sourceIds: [source.id],
  };

  const findings: ResearchFinding[] = [finding];
  const sources: ResearchSource[] = [source];

  const lguIncome = await buildPhLguIncomeFindings(barangay.psgc, barangay.city, retrievedAt);
  if (lguIncome) {
    findings.push(...lguIncome.findings);
    sources.push(...lguIncome.sources);
  }

  await appendBundledPlaceStats(findings, sources, barangay.psgc, retrievedAt, businessCategoryId);

  return { findings, sources, gaps: [...BUNDLED_GAPS] };
}

async function buildPhLguIncomeFindings(
  barangayPsgc: string,
  cityLabelFallback: string,
  retrievedAt: string,
): Promise<Pick<PhBarangayDemographics, "findings" | "sources"> | null> {
  let place: Awaited<ReturnType<typeof findPhPlaceContextByBarangayPsgc>>;
  try {
    place = await findPhPlaceContextByBarangayPsgc(barangayPsgc);
  } catch {
    return null;
  }
  if (!place) return null;

  const cityClass = place.cityMunicipality.incomeClassification?.trim();
  if (!cityClass) return null;

  const lguLevel: PhLguLevel = place.cityMunicipality.kind === "municipality" ? "municipality" : "city";
  const classLabel = formatPhIncomeClassLabel(cityClass);
  const bracket = describePhIncomeClassBracket(lguLevel, cityClass);
  const lguName = place.cityMunicipality.name || cityLabelFallback;

  const excerpt = [
    `${lguName} (${place.cityMunicipality.kind})`,
    `Income classification: ${classLabel}.`,
    bracket ? `RA 11964 average annual regular income band: ${bracket}.` : null,
    "LGU fiscal income class (DOF/BLGF), not household income.",
  ]
    .filter(Boolean)
    .join(" ");

  const source: ResearchSource = {
    id: "src-psa-psgc-lgu-income",
    publisher: PH_LGU_INCOME_CLASSIFICATION.psgcPublisher,
    url: PH_GEOGRAPHY_RELEASE.sourceUrl,
    title: `PSGC ${lguName} — income classification`,
    publishedAt: PH_GEOGRAPHY_RELEASE.asOf.toISOString().slice(0, 10),
    referenceYear: PH_GEOGRAPHY_RELEASE.asOf.getUTCFullYear(),
    retrievedAt,
    excerpt,
  };

  const legalSource: ResearchSource = {
    id: "src-dof-lgu-income-irr",
    publisher: PH_LGU_INCOME_CLASSIFICATION.certifyingAgency,
    url: PH_LGU_INCOME_CLASSIFICATION.irrUrl,
    title: "IRR of RA 11964 (Automatic Income Classification of LGUs)",
    publishedAt: null,
    referenceYear: 2024,
    retrievedAt,
    excerpt:
      "Defines annual regular income and average annual regular income used to classify provinces, cities, and municipalities into income classes.",
  };

  const finding: ResearchFinding = {
    id: "psa-lgu-income-1",
    category: "lgu_income_class",
    indicator: "lgu_income_class",
    finding: `${lguName} is a ${classLabel} ${place.cityMunicipality.kind} under the official LGU income classification (PSGC).`,
    value: null,
    unit: null,
    populationDefinition: null,
    geography: {
      name: lguName,
      level: place.cityMunicipality.kind === "municipality" ? "municipality" : "city",
    },
    evidence: "researched",
    confidence: "high",
    limitations: [
      "Measures local government revenues (average annual regular income), not residents' household income or spending power.",
      "Barangay sites inherit the parent city or municipality class; the class is not barangay-specific.",
    ],
    sourceIds: [source.id, legalSource.id],
  };

  const provinceClass = place.province?.incomeClassification?.trim();
  const findings = [finding];
  const sources = [source, legalSource];

  if (place.province && provinceClass) {
    const provinceLabel = formatPhIncomeClassLabel(provinceClass);
    const provinceBracket = describePhIncomeClassBracket("province", provinceClass);
    const provinceExcerpt = [
      `${place.province.name}`,
      `Income classification: ${provinceLabel}.`,
      provinceBracket ? `RA 11964 band: ${provinceBracket}.` : null,
    ]
      .filter(Boolean)
      .join(" ");

    const provinceSource: ResearchSource = {
      id: "src-psa-psgc-province-income",
      publisher: PH_LGU_INCOME_CLASSIFICATION.psgcPublisher,
      url: PH_GEOGRAPHY_RELEASE.sourceUrl,
      title: `PSGC ${place.province.name} — income classification`,
      publishedAt: PH_GEOGRAPHY_RELEASE.asOf.toISOString().slice(0, 10),
      referenceYear: PH_GEOGRAPHY_RELEASE.asOf.getUTCFullYear(),
      retrievedAt,
      excerpt: provinceExcerpt,
    };

    findings.push({
      id: "psa-lgu-income-2",
      category: "lgu_income_class",
      indicator: "lgu_income_class",
      finding: `${place.province.name} is a ${provinceLabel} province under the official LGU income classification (PSGC).`,
      value: null,
      unit: null,
      populationDefinition: null,
      geography: { name: place.province.name, level: "province" },
      evidence: "researched",
      confidence: "high",
      limitations: [
        "Province-wide LGU fiscal class; does not describe household income in the barangay or city.",
      ],
      sourceIds: [provinceSource.id, legalSource.id],
    });
    sources.push(provinceSource);
  }

  return { findings, sources };
}

async function appendBundledPlaceStats(
  findings: ResearchFinding[],
  sources: ResearchSource[],
  barangayPsgc: string,
  retrievedAt: string,
  businessCategoryId?: string | null,
) {
  let place: Awaited<ReturnType<typeof findPhPlaceContextByBarangayPsgc>>;
  try {
    place = await findPhPlaceContextByBarangayPsgc(barangayPsgc);
  } catch {
    return;
  }
  if (!place) return;

  findings.push({
    id: "psa-urban-rural",
    category: "urbanization",
    indicator: "urbanization",
    finding: `${place.name} is classified as ${place.urbanRural} in the PSGC release.`,
    value: null,
    unit: null,
    populationDefinition: null,
    geography: { name: place.name, level: "barangay" },
    evidence: "measured",
    confidence: "high",
    limitations: ["Urban or rural is the PSA classification of the whole barangay, not the block around the pin."],
    sourceIds: ["src-psa-psgc-urban"],
  });
  sources.push({
    id: "src-psa-psgc-urban",
    publisher: "Philippine Statistics Authority",
    url: PH_GEOGRAPHY_RELEASE.sourceUrl,
    title: `PSGC ${place.name} — urban or rural`,
    publishedAt: PH_GEOGRAPHY_RELEASE.asOf.toISOString().slice(0, 10),
    referenceYear: 2024,
    retrievedAt,
    excerpt: `${place.name} is ${place.urbanRural}.`,
  });

  const cityPopulation = place.cityMunicipality.population2024;
  if (cityPopulation > 0) {
    findings.push({
      id: "psa-city-population-2024",
      category: "population",
      indicator: "population_count",
      finding: `${place.cityMunicipality.name} had ${cityPopulation.toLocaleString("en")} residents in the 2024 Census of Population.`,
      value: cityPopulation,
      unit: "residents",
      populationDefinition: "residents",
      geography: {
        name: place.cityMunicipality.name,
        level: place.cityMunicipality.kind === "municipality" ? "municipality" : "city",
      },
      evidence: "measured",
      confidence: "high",
      limitations: [
        "Covers the whole city or municipality, not the barangay and not the area people can reach from the site.",
      ],
      sourceIds: ["src-psa-city-population"],
    });
    sources.push({
      id: "src-psa-city-population",
      publisher: "Philippine Statistics Authority",
      url: PH_GEOGRAPHY_RELEASE.sourceUrl,
      title: `2024 Census of Population — ${place.cityMunicipality.name}`,
      publishedAt: null,
      referenceYear: 2024,
      retrievedAt,
      excerpt: `${place.cityMunicipality.name} total population: ${cityPopulation.toLocaleString("en")} residents.`,
    });
  }

  try {
    const income = await findPhFamilyIncomeForPlace({
      cityPsgc: place.cityMunicipality.psgc,
      provincePsgc: place.province?.psgc ?? null,
      regionPsgc: place.region.psgc,
    });
    const bundle = phFamilyIncomeBundle(income, retrievedAt);
    if (bundle) {
      findings.push(...bundle.findings);
      sources.push(...bundle.sources);
    }
    const wage = await findPhRegionalWage(place.region.psgc);
    if (wage) {
      const regional = phRegionalWageFinding({
        regionName: place.region.regionName,
        basicPay: wage.basicPay,
        allowance: wage.allowance,
        wageRate: wage.wageRate,
        retrievedAt,
      });
      findings.push(regional.finding);
      sources.push(regional.source);
    }
    const industryKey = industryKeyForBusiness(businessCategoryId);
    if (industryKey) {
      const industry = await findPhIndustryWage(industryKey);
      if (industry) {
        const row = phIndustryWageFinding({ label: industry.label, wageRate: industry.wageRate, retrievedAt });
        findings.push(row.finding);
        sources.push(row.source);
      }
    }
  } catch {
    return;
  }
}

/** Add bundled PSA figures that this research does not already contain. */
export async function mergePhBarangayDemographics(
  research: DemographicsResearch,
  center: Coordinates,
  admin: AdminArea | null,
  siteLabel?: string,
) {
  if (admin?.countryCode !== "PH") return;
  const seed = await fetchPhBarangayDemographics(
    center,
    admin,
    siteLabel,
    research.retrievedAt,
    research.businessCategoryId,
  );
  if (!seed) return;
  appendMissingBundledFindings(research, seed);
}
