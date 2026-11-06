import type {
  DemographicCategory,
  DemographicsResearch,
  ResearchEvidence,
  ResearchGapKind,
  ResearchGeographyLevel,
} from "@/lib/ai/schemas/research-finding";
import { cn } from "@/lib/utils";

export const CATEGORY_LABEL: Record<DemographicCategory, string> = {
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
};

const LEVEL_LABEL: Record<ResearchGeographyLevel, string> = {
  barangay: "Barangay-wide",
  census_tract: "Census tract",
  district: "District-wide",
  municipality: "Municipality-wide",
  city: "City-wide",
  county: "County-wide",
  province: "Province-wide",
  state: "State-wide",
  region: "Region-wide",
  country: "Country-wide",
};

const EVIDENCE: Record<ResearchEvidence, { label: string; className: string }> = {
  measured: { label: "Measured", className: "bg-tertiary-container text-on-tertiary-container" },
  modeled: { label: "Modeled", className: "bg-secondary-container text-on-secondary-container" },
  estimated: { label: "Estimated", className: "bg-primary-fixed text-on-primary-fixed-variant" },
  researched: { label: "Researched", className: "bg-secondary-fixed text-on-secondary-fixed-variant" },
};

const GAP_KIND: Record<ResearchGapKind, string> = {
  no_published: "No reliable published figure found",
  too_broad: "Found only for a wider area",
  outdated: "Found, but the reference year is old",
  conflicting: "Sources disagree",
  low_confidence: "Found, but the source is weak",
  unreadable_source: "The original table could not be read",
};

const UNKNOWN_WITHOUT: Record<DemographicCategory, string> = {
  population: "Population of the city or smaller area",
  households: "Number of households",
  household_size: "Average household size",
  population_density: "Population density",
  age: "Age distribution",
  gender: "Gender distribution",
  household_income: "Household income",
  poverty: "Poverty indicators",
  employment: "Employment and unemployment",
  population_growth: "Population growth",
  daytime_population: "Daytime versus residential population",
  urbanization: "Residential development trends",
};

/** What the research could not establish, always including the catchment itself. */
export function remainingUnknowns(research: DemographicsResearch) {
  const found = new Set(research.findings.map((finding) => finding.category));
  return [
    "Population within the area people can actually reach",
    ...(Object.keys(UNKNOWN_WITHOUT) as DemographicCategory[])
      .filter((category) => !found.has(category))
      .map((category) => UNKNOWN_WITHOUT[category]),
  ];
}

function formatValue(value: number | null, unit: string | null) {
  if (value === null) return null;
  return `${value.toLocaleString("en")}${unit ? ` ${unit}` : ""}`;
}

/** Researched demographic context. Never a score and never a catchment count. */
export function PeopleResearch({
  research,
  compact = false,
  categories,
}: {
  research: DemographicsResearch;
  compact?: boolean;
  categories?: DemographicCategory[];
}) {
  const findings = categories
    ? research.findings.filter((finding) => categories.includes(finding.category))
    : research.findings;
  const sourceById = new Map(research.sources.map((source) => [source.id, source]));
  const levels = [...new Set(findings.map((finding) => LEVEL_LABEL[finding.geography.level]))];
  const gaps = (research.gapDetails ?? []).filter((gap) =>
    categories ? categories.some((category) => gap.indicator === category || gap.indicator.toLowerCase().includes(CATEGORY_LABEL[category].toLowerCase())) : true,
  );

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="rounded bg-secondary-fixed px-1.5 py-0.5 text-xs font-semibold text-on-secondary-fixed-variant">
          Research-based context
        </span>
        {levels.map((level) => (
          <span className="rounded bg-surface-container px-1.5 py-0.5 text-xs font-semibold text-outline" key={level}>
            {level}
          </span>
        ))}
        <span className="rounded bg-surface-container px-1.5 py-0.5 text-xs font-semibold text-outline">
          Not catchment-level
        </span>
      </div>

      {findings.length === 0 ? (
        <p>No usable published figure was confirmed for this part of the research.</p>
      ) : null}

      <ul className="flex flex-col gap-2">
        {findings.map((finding) => {
          const source = sourceById.get(finding.sourceIds[0]);
          const value = formatValue(finding.value, finding.unit);
          return (
            <li className="flex flex-col gap-0.5" key={finding.id}>
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-semibold text-primary">
                  {CATEGORY_LABEL[finding.category]}
                  {value ? <span className="ml-1.5 text-sm tabular-nums">{value}</span> : null}
                </span>
                <span
                  className={cn(
                    "shrink-0 rounded px-1.5 py-0.5 text-xs font-semibold",
                    EVIDENCE[finding.evidence].className,
                  )}
                >
                  {EVIDENCE[finding.evidence].label}
                </span>
              </div>
              <p>{finding.finding}</p>
              <p className="text-sm text-outline">
                {LEVEL_LABEL[finding.geography.level]} · {finding.geography.name}
                {source?.referenceYear ? ` · ${source.referenceYear}` : ""} · {finding.confidence} confidence
              </p>
              {source ? (
                <p className="text-sm text-outline">
                  Source:{" "}
                  <a className="underline hover:text-primary" href={source.url} rel="noreferrer" target="_blank">
                    {source.publisher}
                  </a>
                  {source.title ? ` · ${source.title}` : ""}
                </p>
              ) : null}
              {!compact && finding.limitations.length > 0 ? (
                <ul className="list-disc pl-4 text-sm text-outline">
                  {finding.limitations.map((limitation) => (
                    <li key={limitation}>{limitation}</li>
                  ))}
                </ul>
              ) : null}
            </li>
          );
        })}
      </ul>

      {research.contradictions.length > 0 ? (
        <div>
          <h5 className="font-semibold text-on-error-container">Sources disagree</h5>
          <ul className="list-disc pl-4">
            {research.contradictions.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {!compact && gaps.length > 0 ? (
        <div>
          <h5 className="font-semibold text-primary">What the search could not confirm</h5>
          <ul className="list-disc pl-4">
            {gaps.map((gap) => (
              <li key={`${gap.kind}-${gap.indicator}`}>
                <span className="font-semibold">{GAP_KIND[gap.kind]}.</span> {gap.indicator}: {gap.note}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {!compact && !categories ? (
        <div>
          <h5 className="font-semibold text-primary">What remains unknown</h5>
          <ul className="list-disc pl-4">
            {remainingUnknowns(research).map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
