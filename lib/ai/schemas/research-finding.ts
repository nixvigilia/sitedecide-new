import { z } from "zod";

/**
 * Researched evidence kept beside the scored assessment. Nothing here is read
 * by the scoring methodology, so a finding can never become a score.
 */
export const RESEARCH_CONTEXT_VERSION = "2026.11-1";

/**
 * measured = a published statistic stated on the source page
 * modeled = a demographic or geospatial model
 * estimated = calculated from other figures, with the assumption stated
 * researched = qualitative context supported by a published source
 */
export const researchEvidenceSchema = z.enum(["measured", "modeled", "estimated", "researched"]);

/** Site and neighborhood are excluded so an area-wide figure cannot pose as a catchment count. */
export const researchGeographyLevelSchema = z.enum([
  "barangay",
  "census_tract",
  "district",
  "municipality",
  "city",
  "county",
  "province",
  "state",
  "region",
  "country",
]);

export const demographicCategorySchema = z.enum([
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
  /** DOF/BLGF LGU fiscal class from PSA PSGC — not household income. */
  "lgu_income_class",
]);

/** The measurement being compared. Count, share, growth, and density are never the same indicator. */
export const demographicIndicatorSchema = z.enum([
  "population_count",
  "population_share",
  "population_growth",
  "population_density",
  "households",
  "household_size",
  "age",
  "gender",
  "household_income",
  "poverty",
  "employment",
  "daytime_population",
  "urbanization",
  "lgu_income_class",
]);

/** Why an indicator has no usable finding. These are not the same situation. */
export const researchGapKindSchema = z.enum([
  "no_published",
  "too_broad",
  "outdated",
  "conflicting",
  "low_confidence",
  "unreadable_source",
]);

export const researchConfidenceSchema = z.enum(["high", "medium", "low"]);

export const researchSourceSchema = z.object({
  id: z.string(),
  publisher: z.string(),
  url: z.string(),
  title: z.string().nullable(),
  publishedAt: z.string().nullable(),
  referenceYear: z.number().int().nullable(),
  retrievedAt: z.string(),
  /** Text from the fetched page that contains the figure. */
  excerpt: z.string(),
});

export const researchFindingSchema = z.object({
  id: z.string(),
  category: demographicCategorySchema,
  /** Finer than category. Older saved research omits it and is inferred from category and unit. */
  indicator: demographicIndicatorSchema.optional(),
  finding: z.string(),
  value: z.number().nullable(),
  unit: z.string().nullable(),
  /** Residents, household population, daytime population, or another definition the source names. */
  populationDefinition: z.string().nullable().optional(),
  geography: z.object({ name: z.string(), level: researchGeographyLevelSchema }),
  evidence: researchEvidenceSchema,
  confidence: researchConfidenceSchema,
  limitations: z.array(z.string()),
  sourceIds: z.array(z.string()).min(1),
});

export const researchGapSchema = z.object({
  indicator: z.string(),
  kind: researchGapKindSchema,
  note: z.string(),
});

export const demographicsCatchmentSchema = z.object({
  radiusMeters: z.number().int().positive(),
  censusYear: z.number().int(),
  barangayCount: z.number().int().nonnegative(),
  populationSum: z.number().int().nonnegative(),
});

export const demographicsResearchSchema = z.object({
  version: z.string(),
  site: z.object({ label: z.string(), latitude: z.number(), longitude: z.number() }),
  businessCategoryId: z.string().nullable(),
  adminLabel: z.string().nullable(),
  retrievedAt: z.string(),
  findings: z.array(researchFindingSchema),
  /** Sources that disagree on the same figure. Both findings stay in the list. */
  contradictions: z.array(z.string()),
  /** Checks that could not produce a usable finding. */
  gaps: z.array(z.string()),
  /** Classified gaps. Older saved research omits this and still parses. */
  gapDetails: z.array(researchGapSchema).optional(),
  sources: z.array(researchSourceSchema),
  /**
   * Map circle catchment (Philippine pins). Sum of whole-baranggay census populations whose
   * centroids fall inside the radius — not the same as demographics findings geography.
   */
  catchment: demographicsCatchmentSchema.optional(),
});

export type ResearchEvidence = z.infer<typeof researchEvidenceSchema>;
export type ResearchGeographyLevel = z.infer<typeof researchGeographyLevelSchema>;
export type DemographicCategory = z.infer<typeof demographicCategorySchema>;
export type DemographicIndicator = z.infer<typeof demographicIndicatorSchema>;
export type ResearchGapKind = z.infer<typeof researchGapKindSchema>;
export type ResearchGap = z.infer<typeof researchGapSchema>;

import {
  isInternationalStatisticsHost,
  isNationalStatisticsHost,
  STATISTICAL_PUBLICATION,
} from "@/lib/ai/demographic-publishers";

const MODEL_HOST = /(^|\.)(worldpop\.org|datacommons\.org|arcgis\.com|esri\.com)$/i;

/**
 * How a checked page should be labeled. A national statistics release or a census
 * publication is measured. A government host that does not publish the statistic
 * stays researched, as does a secondary compiler such as PhilAtlas.
 */
export function classifyPublishedEvidence(input: {
  government: boolean;
  hostname: string;
  pageText: string;
  statedAsEstimate: boolean;
}): ResearchEvidence {
  const host = input.hostname.replace(/^www\./, "");
  const text = input.pageText.toLowerCase();
  if (MODEL_HOST.test(host) || /\b(modelled|modeled|worldpop)\b/.test(text)) return "modeled";
  if (input.statedAsEstimate) return "estimated";
  const censusPublication = STATISTICAL_PUBLICATION.test(input.pageText);
  if (isNationalStatisticsHost(host) || (censusPublication && (input.government || isInternationalStatisticsHost(host)))) {
    return "measured";
  }
  return "researched";
}
export type ResearchSource = z.infer<typeof researchSourceSchema>;
export type ResearchFinding = z.infer<typeof researchFindingSchema>;
export type DemographicsResearch = z.infer<typeof demographicsResearchSchema>;

/** Shown when search or page reading failed. This is not a finding that the place has no statistics. */
export const DEMOGRAPHICS_LOOKUP_FAILED =
  "The demographics lookup did not finish for this target location. No figures were confirmed. This is a failed lookup, not a finding that nothing is published.";

export function demographicsLookupFailed(research: { findings: readonly unknown[]; gaps: readonly string[] }) {
  return (
    research.findings.length === 0 &&
    research.gaps.some(
      (gap) =>
        gap.startsWith("The demographics lookup did not finish") ||
        gap.includes("could not be opened") ||
        gap.includes("could not be looked up"),
    )
  );
}

const SHARE_UNIT = /percent|share|proportion|%/;
const DENSITY_UNIT = /km|density|hectare|sq/;

/** Indicator used for contradiction checks when a saved finding has no explicit indicator. */
export function inferDemographicIndicator(finding: {
  category: DemographicCategory;
  indicator?: DemographicIndicator;
  unit: string | null;
}): DemographicIndicator {
  if (finding.indicator) return finding.indicator;
  const unit = (finding.unit ?? "").toLowerCase();
  if (finding.category === "population") {
    if (SHARE_UNIT.test(unit)) return "population_share";
    if (DENSITY_UNIT.test(unit)) return "population_density";
    return "population_count";
  }
  if (finding.category === "population_growth") return "population_growth";
  if (finding.category === "population_density") return "population_density";
  return finding.category;
}

function contradictionKey(finding: ResearchFinding, year: number | null | "unknown") {
  const indicator = inferDemographicIndicator(finding);
  const unit = (finding.unit ?? "").trim().toLowerCase();
  const definition = (finding.populationDefinition ?? "").trim().toLowerCase();
  const geography = finding.geography.name.trim().toLowerCase().replace(/\s+/g, " ");
  return `${indicator}|${geography}|${unit}|${year ?? "unknown"}|${definition}`;
}

/**
 * Disagree only when two findings are the same indicator, place, unit, period, and population definition.
 * A count, a share, a growth rate, and a density are not a conflict.
 */
export function findDemographicContradictions(findings: ResearchFinding[], sources: ResearchSource[]) {
  const yearOf = new Map(sources.map((source) => [source.id, source.referenceYear]));
  const hostOf = new Map(
    sources.map((source) => {
      try {
        return [source.id, new URL(source.url).hostname.replace(/^www\./, "")] as const;
      } catch {
        return [source.id, source.publisher.toLowerCase()] as const;
      }
    }),
  );
  const groups = new Map<string, ResearchFinding[]>();
  for (const finding of findings) {
    const year = yearOf.get(finding.sourceIds[0]) ?? "unknown";
    const key = contradictionKey(finding, year);
    groups.set(key, [...(groups.get(key) ?? []), finding]);
  }
  return [...groups.values()]
    .filter((group) => new Set(group.map((finding) => finding.value)).size > 1)
    .map((group) => {
      const hosts = new Set(group.map((finding) => hostOf.get(finding.sourceIds[0]) ?? ""));
      const samePublisher = hosts.size === 1;
      const label = inferDemographicIndicator(group[0]).replaceAll("_", " ");
      const figures = group.map((finding) => finding.value?.toLocaleString("en") ?? "no figure").join(" vs ");
      const note = samePublisher
        ? " These pages are from the same publisher and are not independent confirmation."
        : "";
      return `Sources disagree on ${label} for ${group[0].geography.name} (${group[0].unit ?? "unspecified unit"}): ${figures}.${note}`;
    });
}

export function parseDemographicsResearch(value: unknown): DemographicsResearch | null {
  const parsed = demographicsResearchSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

/** Digits of a number as pages print them: 496794, 496,794, 496 794, or 496.794. */
export function figureAppearsIn(text: string, value: number) {
  const digits = String(Math.round(Math.abs(value)));
  const compact = text.replace(/(\d)[,.\s\u00a0](?=\d{3}\b)/g, "$1");
  const pattern = new RegExp(`(^|[^\\d])${digits}([^\\d]|$)`);
  return pattern.test(text) || pattern.test(compact);
}

export function excerptAround(text: string, value: number, radius = 160) {
  const digits = String(Math.round(Math.abs(value)));
  const grouped = digits.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const index = [grouped, digits].map((form) => text.indexOf(form)).find((at) => at >= 0) ?? -1;
  if (index < 0) return text.slice(0, radius * 2).trim();
  return text.slice(Math.max(0, index - radius), index + grouped.length + radius).trim();
}
