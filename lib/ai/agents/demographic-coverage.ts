import type { DemographicCategory } from "@/lib/ai/schemas/research-finding";
import {
  isInternationalStatisticsHost,
  isNationalStatisticsHost,
  isSecondaryPublisherHost,
  nationalStatisticsHosts,
  STATISTICAL_PUBLICATION,
} from "@/lib/ai/demographic-publishers";
import { findBusinessCategory } from "@/lib/map/categories";
import type { AdminArea } from "@/lib/mapbox/search";
import { isGovernmentHost } from "@/lib/site-context/developments";

const STATISTICAL_HINT = /\b(census|population|household|demographic|statistic|unemployment|poverty|income)\b/i;

const DEFAULT_INDICATORS: DemographicCategory[] = [
  "population",
  "households",
  "household_size",
  "population_density",
  "age",
  "gender",
  "household_income",
  "poverty",
  "employment",
  "population_growth",
  "daytime_population",
  "urbanization",
];

const PROFILES: {
  id: "coffee" | "childcare" | "clinic" | "fitness";
  ids: ReadonlySet<string>;
  text: RegExp;
  note: string;
  categories: DemographicCategory[];
}[] = [
  {
    id: "coffee",
    ids: new Set(["cafe", "coffee", "coffee_shop", "coffee_roaster", "turkish_coffeehouse"]),
    text: /\b(caf[eé]|coffee shop|coffeehouse)\b/i,
    note: "Café or coffee shop. Prefer working-age population, daytime population, households, and density.",
    categories: ["age", "daytime_population", "households", "population_density"],
  },
  {
    id: "childcare",
    ids: new Set(["childcare", "kindergarten"]),
    text: /\b(childcare|child care|daycare|day care|kindergarten|preschool|nursery)\b/i,
    note: "Childcare. Prefer households, age distribution, and population growth.",
    categories: ["households", "age", "population_growth", "population"],
  },
  {
    id: "clinic",
    ids: new Set(["medical_clinic", "hospital", "dentist", "doctors_office", "pharmacy"]),
    text: /\b(clinic|hospital|dentist|pharmacy|doctor)\b/i,
    note: "Clinic or health practice. Prefer age distribution, population, and household density.",
    categories: ["age", "population", "population_density", "households"],
  },
  {
    id: "fitness",
    ids: new Set(["fitness_center"]),
    text: /\b(gym|fitness)\b/i,
    note: "Gym or fitness center. Prefer working-age population, income indicators, and density.",
    categories: ["age", "household_income", "population_density", "population"],
  },
];

const FOCUS_INDICATORS: { pattern: RegExp; category: DemographicCategory }[] = [
  { pattern: /\b(income|wages?|salar(?:y|ies))\b/i, category: "household_income" },
  { pattern: /\bpoverty\b/i, category: "poverty" },
  { pattern: /\b(employment|unemployment|jobs?|labour|labor)\b/i, category: "employment" },
  { pattern: /\b(daytime|commuters?)\b/i, category: "daytime_population" },
  { pattern: /\b(age|children|child|elderly|seniors?|working-age|working age)\b/i, category: "age" },
  { pattern: /\b(growth|growing)\b/i, category: "population_growth" },
  { pattern: /\bhouseholds?\b/i, category: "households" },
  { pattern: /\bdensity\b/i, category: "population_density" },
  { pattern: /\b(gender|women|female|male)\b/i, category: "gender" },
  { pattern: /\bpopulation\b/i, category: "population" },
];

/** One extra search when the lead indicators are often published apart from the population table. */
const SUPPLEMENTAL_TERM: Partial<Record<DemographicCategory, string>> = {
  household_income: "household income",
  poverty: "poverty statistics",
  employment: "employment unemployment",
  daytime_population: "daytime population",
};

export const DEMOGRAPHIC_STALE_AFTER_YEARS = 10;
const MAX_QUERIES = 3;

export type DemographicSourceTier =
  | "national_statistics"
  | "local_government"
  | "international"
  | "secondary"
  | "other";

export type DemographicFocus = {
  profileId: "coffee" | "childcare" | "clinic" | "fitness" | null;
  profileNote: string | null;
  categories: DemographicCategory[];
  focusCategories: DemographicCategory[];
};

export function pageStatesOfficialStatistic(hostname: string, pageText: string) {
  return isNationalStatisticsHost(hostname) || STATISTICAL_PUBLICATION.test(pageText);
}

function unique(categories: DemographicCategory[]) {
  return [...new Set(categories)];
}

function focusCategories(focus?: string) {
  if (!focus) return [];
  const found: DemographicCategory[] = [];
  for (const item of FOCUS_INDICATORS) {
    if (item.pattern.test(focus)) found.push(item.category);
  }
  return unique(found);
}

/** Indicator order for this business. Profile matches lead; a focus question is placed first. */
export function demographicFocus(businessCategoryId: string | null | undefined, focus?: string): DemographicFocus {
  const business = findBusinessCategory(businessCategoryId);
  const id = business?.id ?? null;
  const profile =
    PROFILES.find((item) => (id ? item.ids.has(id) : false)) ??
    PROFILES.find((item) => item.text.test(focus ?? "")) ??
    null;
  const mentioned = focusCategories(focus);
  return {
    profileId: profile?.id ?? null,
    profileNote: profile?.note ?? null,
    focusCategories: mentioned,
    categories: unique([...mentioned, ...(profile?.categories ?? []), ...DEFAULT_INDICATORS]),
  };
}

function supplementalTerm(categories: DemographicCategory[]) {
  for (const category of categories.slice(0, 4)) {
    const term = SUPPLEMENTAL_TERM[category];
    if (term) return term;
  }
  return null;
}

export function placeSearchTerms(admin: AdminArea | null, siteLabel?: string) {
  const adminNames = admin?.names.filter(Boolean) ?? [];
  const lead = siteLabel?.split(",")[0]?.trim();
  const names =
    lead && !adminNames.some((name) => name.toLowerCase().includes(lead.toLowerCase().slice(0, 4)))
      ? [lead, ...adminNames]
      : adminNames;
  return names.slice(0, 3).join(" ");
}

/**
 * At most three searches: official site query when we know the statistics office,
 * one open census query (or a country-level official query), and one business
 * supplement when income, jobs, poverty, or daytime population leads.
 */
export function demographicSearchQueries(input: {
  admin: AdminArea | null;
  siteLabel?: string;
  businessCategoryId?: string | null;
  focus?: string;
}) {
  const place = placeSearchTerms(input.admin, input.siteLabel);
  if (!place) return [];
  const code = input.admin?.countryCode?.toUpperCase() ?? null;
  const host = nationalStatisticsHosts(code)[0];
  const country = input.admin?.country?.trim();
  const open = `${place} population census`.slice(0, 128);
  const queries = host
    ? [`${place} population site:${host}`.slice(0, 128), open]
    : [
        [place, country, "population census"].filter(Boolean).join(" ").slice(0, 128),
        `${place} official statistics population`.slice(0, 128),
      ];
  const term = supplementalTerm(demographicFocus(input.businessCategoryId, input.focus).categories);
  if (term) {
    const extra = `${place} ${term}`.slice(0, 128);
    if (!queries.includes(extra)) queries.push(extra);
  }
  return queries.slice(0, MAX_QUERIES);
}

function formatBonus(url: string) {
  const path = (() => {
    try {
      return new URL(url).pathname.toLowerCase();
    } catch {
      return url.toLowerCase();
    }
  })();
  if (path.endsWith(".pdf")) return 0;
  if (path.endsWith(".csv") || path.endsWith(".xlsx") || path.endsWith(".xls")) return 1;
  return 2;
}

const TIER_SCORE: Record<DemographicSourceTier, number> = {
  national_statistics: 50,
  local_government: 40,
  international: 30,
  secondary: 20,
  other: 10,
};

export function demographicSourceTier(
  input: { url: string; title?: string | null; snippet?: string | null },
  countryCode?: string | null,
): DemographicSourceTier {
  let host = "";
  try {
    host = new URL(input.url).hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return "other";
  }
  if (isNationalStatisticsHost(host, countryCode)) return "national_statistics";
  const hint = `${input.url} ${input.title ?? ""} ${input.snippet ?? ""}`;
  if (isGovernmentHost(host) && STATISTICAL_HINT.test(hint)) return "local_government";
  if (isInternationalStatisticsHost(host)) return "international";
  if (isSecondaryPublisherHost(host, countryCode)) return "secondary";
  return "other";
}

function candidateHost(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return url;
  }
}

/**
 * One URL per publisher before a second page from the same host.
 * Several pages from one compiler are not several independent sources.
 */
export function selectDemographicPages<T extends { url: string }>(
  candidates: T[],
  countryCode: string | null | undefined,
  attemptLimit: number,
) {
  const seen = new Set<string>();
  const unique = [...candidates]
    .sort((a, b) => scoreDemographicCandidate(b, countryCode) - scoreDemographicCandidate(a, countryCode))
    .filter((item) => {
      if (seen.has(item.url)) return false;
      seen.add(item.url);
      return true;
    });
  const picked: T[] = [];
  const hosts = new Set<string>();
  for (const item of unique) {
    if (picked.length >= attemptLimit) break;
    const host = candidateHost(item.url);
    if (hosts.has(host)) continue;
    hosts.add(host);
    picked.push(item);
  }
  if (picked.length < Math.min(3, attemptLimit)) {
    for (const item of unique) {
      if (picked.length >= attemptLimit) break;
      if (picked.includes(item)) continue;
      picked.push(item);
    }
  }
  return picked;
}

/** Higher scores are opened first. A government host without statistical content stays below secondary compilers. */
export function scoreDemographicCandidate(
  input: { url: string; title?: string | null; snippet?: string | null },
  countryCode?: string | null,
) {
  try {
    new URL(input.url);
  } catch {
    return 0;
  }
  return TIER_SCORE[demographicSourceTier(input, countryCode)] + formatBonus(input.url);
}

/** Top search hits in the order they were returned. An open query comes before a site-limited one. */
export function leadingSearchResults<T extends { url: string }>(
  searches: { query: string; results: T[] }[],
  limit: number,
) {
  const ordered = [
    ...searches.filter((search) => !/\bsite:/i.test(search.query)),
    ...searches.filter((search) => /\bsite:/i.test(search.query)),
  ];
  const seen = new Set<string>();
  const picked: T[] = [];
  for (const search of ordered) {
    for (const result of search.results) {
      if (picked.length >= limit) return picked;
      if (seen.has(result.url)) continue;
      seen.add(result.url);
      picked.push(result);
    }
  }
  return picked;
}

export function demographicConfidence(input: {
  tier: DemographicSourceTier;
  referenceYear: number | null;
  statisticalPublication: boolean;
  nowYear?: number;
}) {
  const year = input.nowYear ?? new Date().getUTCFullYear();
  if (input.referenceYear === null || input.referenceYear < year - DEMOGRAPHIC_STALE_AFTER_YEARS) return "low" as const;
  if (input.tier === "national_statistics") return "high" as const;
  if (input.tier === "secondary") return "medium" as const;
  if (input.statisticalPublication && (input.tier === "local_government" || input.tier === "international")) {
    return "medium" as const;
  }
  return "low" as const;
}
