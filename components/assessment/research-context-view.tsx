import type {
  DemographicCategory,
  DemographicsResearch,
  ResearchEvidence,
  ResearchGapKind,
  ResearchGeographyLevel,
} from "@/lib/ai/schemas/research-finding";
import { findingContextLine, findingMetricLabel, lguClassHeadline } from "@/lib/assessment/finding-display";
import { formatDistance } from "@/lib/format";
import { formatBarangayCatchmentLine } from "@/lib/map/barangays";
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
  lgu_income_class: "LGU income class",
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
  lgu_income_class: "LGU fiscal income class (not household income)",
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

const LEVEL_ORDER: ResearchGeographyLevel[] = [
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
];

function splitValue(value: number | null, unit: string | null) {
  if (value === null) return { headline: null as string | null, caption: null as string | null };
  if (unit?.startsWith("PHP")) {
    return {
      headline: `₱${value.toLocaleString("en-PH")}`,
      caption: unit.replace(/^PHP\s*/i, "") || null,
    };
  }
  return {
    headline: value.toLocaleString("en"),
    caption: unit,
  };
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
  const groups = LEVEL_ORDER.flatMap((level) => {
    const named = new Map<string, typeof findings>();
    for (const finding of findings) {
      if (finding.geography.level !== level) continue;
      const bucket = named.get(finding.geography.name) ?? [];
      bucket.push(finding);
      named.set(finding.geography.name, bucket);
    }
    return [...named.entries()].map(([name, items]) => ({ level, name, items }));
  });

  const catchment = research.catchment;

  return (
    <div className="flex flex-col gap-3">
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
          Published geographies only
        </span>
      </div>

      {catchment && catchment.barangayCount > 0 ? (
        <section className="flex flex-col gap-1 rounded-lg border border-sky/25 bg-sky-container/30 p-2.5">
          <h5 className="text-xs font-semibold tracking-wide text-primary uppercase">
            Map catchment · {formatDistance(catchment.radiusMeters)}
          </h5>
          <p className="text-lg leading-tight font-semibold text-primary tabular-nums">
            {catchment.populationSum.toLocaleString("en")}
            <span className="ml-1 text-xs font-medium text-outline">residents (summed barangay censuses)</span>
          </p>
          <p className="text-[11px] leading-snug text-outline">
            {formatBarangayCatchmentLine({
              count: catchment.barangayCount,
              population: catchment.populationSum,
              censusYear: catchment.censusYear,
            })}
          </p>
          <p className="text-[11px] text-outline">
            Income, FIES, and LGU class below refer to city, province, or region tables — not this circle total.
          </p>
        </section>
      ) : null}

      {findings.length === 0 ? (
        <p>No usable published figure was confirmed for this part of the research.</p>
      ) : null}

      {groups.map((group) => (
        <section className="flex flex-col gap-1.5" key={`${group.level}-${group.name}`}>
          <h5 className="text-xs font-semibold tracking-wide text-outline uppercase">
            {group.name}
            <span className="ml-1.5 font-medium normal-case tracking-normal">{LEVEL_LABEL[group.level]}</span>
          </h5>
          <ul className={cn("grid items-start gap-2", compact ? "grid-cols-1" : "grid-cols-1 sm:grid-cols-2 xl:grid-cols-3")}>
            {group.items.map((finding) => {
              const source = sourceById.get(finding.sourceIds[0]);
              const value = splitValue(finding.value, finding.unit);
              const metricLabel = findingMetricLabel(finding);
              const contextLine = findingContextLine(finding);
              const lguClass = lguClassHeadline(finding);
              return (
                <li
                  className="flex min-w-0 flex-col gap-1 rounded-lg border border-primary/8 bg-surface-container-lowest p-2.5"
                  key={finding.id}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-semibold text-outline">{metricLabel}</span>
                    <span
                      className={cn(
                        "shrink-0 rounded px-1.5 py-0.5 text-xs font-semibold",
                        EVIDENCE[finding.evidence].className,
                      )}
                    >
                      {EVIDENCE[finding.evidence].label}
                    </span>
                  </div>
                  {lguClass ? (
                    <p className="text-lg leading-tight font-semibold text-primary">{lguClass}</p>
                  ) : value.headline ? (
                    <p className="text-lg leading-tight font-semibold text-primary tabular-nums">
                      {value.headline}
                      {value.caption ? (
                        <span className="ml-1 text-xs font-medium text-outline">{value.caption}</span>
                      ) : null}
                    </p>
                  ) : (
                    <p className="font-semibold text-primary">{finding.finding}</p>
                  )}
                  {contextLine ? <p className="text-[11px] leading-snug text-outline">{contextLine}</p> : null}
                  {value.headline && !compact ? <p className="text-sm text-slate">{finding.finding}</p> : null}
                  <p className="text-xs text-outline">
                    {source?.referenceYear ? `${source.referenceYear} · ` : ""}
                    {finding.confidence} confidence
                    {source ? (
                      <>
                        {" · "}
                        <a className="underline hover:text-primary" href={source.url} rel="noreferrer" target="_blank">
                          {source.publisher}
                        </a>
                      </>
                    ) : null}
                  </p>
                  {!compact && finding.limitations.length > 0 ? (
                    <ul className="list-disc pl-4 text-xs text-outline">
                      {finding.limitations.map((limitation) => (
                        <li key={limitation}>{limitation}</li>
                      ))}
                    </ul>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </section>
      ))}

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
