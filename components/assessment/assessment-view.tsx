"use client";

import { useEffect, useRef, type ReactNode } from "react";

import { PeopleResearch } from "@/components/assessment/research-context-view";
import { DevelopmentOutlook, EnvironmentalRisks } from "@/components/assessment/site-context-view";
import { assessmentMapView } from "@/lib/assessment/map-view";
import {
  bandText,
  competitionCaveat,
  environmentalFindings,
  observedCountText,
  sourceUsage,
  visibleFindings,
} from "@/lib/assessment/report";
import { evaluateSuitability, type SuitabilityResult } from "@/lib/assessment/suitability";
import type { MarketOpportunityResearch } from "@/lib/ai/schemas/market-opportunity";
import type { PlaceGroup, SiteAssessment } from "@/lib/assessment/schema";
import { formatDateTime, formatDistance } from "@/lib/format";
import type { DemographicCategory, DemographicsResearch } from "@/lib/ai/schemas/research-finding";
import type { MapView } from "@/lib/map/schema";
import type { SiteContext } from "@/lib/site-context/schema";

const PEOPLE_CONTEXT: DemographicCategory[] = [
  "population",
  "households",
  "household_size",
  "population_density",
  "age",
  "gender",
  "daytime_population",
];

const MARKET_CONTEXT: DemographicCategory[] = [
  "household_income",
  "poverty",
  "employment",
  "population_growth",
  "urbanization",
];

const PROFILE_LABEL = { walking: "walk", driving: "drive", cycling: "bike ride" } as const;

export type PlaceFocus = { latitude: number; longitude: number; label: string };

export function AssessmentView({
  assessment,
  siteContext = null,
  researchContext = null,
  marketContext = null,
  variant = "card",
  onShowMap,
  onSelectPlace,
}: {
  assessment: SiteAssessment;
  /** Outlook and hazard snapshot saved with the report. */
  siteContext?: SiteContext | null;
  /** Researched demographics saved with the report. Wider-area context, not catchment customers. */
  researchContext?: DemographicsResearch | null;
  marketContext?: MarketOpportunityResearch | null;
  variant?: "card" | "report";
  onShowMap?: (view: MapView) => void;
  onSelectPlace?: (place: PlaceFocus) => void;
}) {
  return variant === "report" ? (
    <Report
      assessment={assessment}
      marketContext={marketContext}
      onSelectPlace={onSelectPlace}
      researchContext={researchContext}
      siteContext={siteContext}
    />
  ) : (
    <Card
      assessment={assessment}
      marketContext={marketContext}
      onShowMap={onShowMap}
      researchContext={researchContext}
      siteContext={siteContext}
    />
  );
}

function suitabilityFor(
  assessment: SiteAssessment,
  siteContext: SiteContext | null,
  researchContext: DemographicsResearch | null,
  marketContext: MarketOpportunityResearch | null,
) {
  return evaluateSuitability({ assessment, demographics: researchContext, market: marketContext, siteContext });
}

function Card({
  assessment,
  siteContext,
  researchContext,
  marketContext,
  onShowMap,
}: {
  assessment: SiteAssessment;
  siteContext: SiteContext | null;
  researchContext: DemographicsResearch | null;
  marketContext: MarketOpportunityResearch | null;
  onShowMap?: (view: MapView) => void;
}) {
  const suitability = suitabilityFor(assessment, siteContext, researchContext, marketContext);
  return (
    <div className="flex flex-col gap-4 rounded-xl border border-primary/8 bg-white p-4 text-sm text-slate shadow-level-1">
      <Header assessment={assessment} onShowMap={onShowMap} />
      <BriefIntro suitability={suitability} />
      <SuitabilityLists suitability={suitability} />
    </div>
  );
}

function Report({
  assessment,
  siteContext,
  researchContext,
  marketContext,
  onSelectPlace,
}: {
  assessment: SiteAssessment;
  siteContext: SiteContext | null;
  researchContext: DemographicsResearch | null;
  marketContext: MarketOpportunityResearch | null;
  onSelectPlace?: (place: PlaceFocus) => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  const findings = visibleFindings(assessment);
  const environmental = environmentalFindings(findings);
  const suitability = suitabilityFor(assessment, siteContext, researchContext, marketContext);
  const caveat = competitionCaveat(assessment);

  useEffect(() => {
    const expand = () => root.current?.querySelectorAll("details").forEach((details) => (details.open = true));
    window.addEventListener("beforeprint", expand);
    return () => window.removeEventListener("beforeprint", expand);
  }, []);

  return (
    <div className="flex flex-col gap-3 text-sm text-slate" ref={root}>
      <Header assessment={assessment} large />
      <nav aria-label="Report sections" className="flex flex-wrap gap-2 text-xs print:hidden">
        {[
          ["overview", "Brief"],
          ["opportunity", "Opportunity"],
          ["customers", "Customers"],
          ["area", "Surrounding area"],
          ["risks", "Risks"],
          ["sources", "Sources"],
        ].map(([id, label]) => (
          <a className="rounded-full border border-primary/10 px-2.5 py-1 font-semibold text-primary hover:bg-surface-container-low" href={`#${id}`} key={id}>
            {label}
          </a>
        ))}
      </nav>

      <section className="flex flex-col gap-3" id="overview">
        <p className="text-xs font-semibold tracking-wide text-outline uppercase">Location decision brief</p>
        <BriefIntro suitability={suitability} />
        <SuitabilityLists suitability={suitability} />
        {suitability.outdatedAssessment ? (
          <p className="text-sm text-outline">This saved assessment needs to be run again before its place groups are treated as current.</p>
        ) : null}
      </section>

      <ReportSection id="opportunity" title="The opportunity" note={researchNote(suitability.research.market)} open>
        <p>What suggests people might want this business here, and what is still only a possibility.</p>
        <MarketBlock research={marketContext} />
      </ReportSection>

      <ReportSection id="customers" title="Customers and market" note={researchNote(suitability.research.demographics)}>
        <p>
          Published figures describe the area they name. They are not the number of people who can reach this site, and they are not customers.
        </p>
        {researchContext ? (
          <>
            <h4 className="font-semibold text-primary">Who lives and works in the wider area</h4>
            <PeopleResearch categories={PEOPLE_CONTEXT} research={researchContext} />
            <h4 className="font-semibold text-primary">Income, jobs, and growth</h4>
            <PeopleResearch categories={MARKET_CONTEXT} research={researchContext} />
          </>
        ) : (
          <p>Demographics were not researched for this save.</p>
        )}
      </ReportSection>

      <ReportSection id="area" title="The surrounding area" open>
        <p>
          Direct competitors: {observedCountText(assessment.direct)}. Selecting a place highlights it on the map. A capped listing is a minimum, not a complete count.
        </p>
        {caveat ? <p>{caveat}</p> : null}
        <h4 className="font-semibold text-primary">Competitors</h4>
        <Competition assessment={assessment} onSelectPlace={onSelectPlace} showNearest />
        <h4 className="font-semibold text-primary">How customers can get here</h4>
        <Accessibility assessment={assessment} />
        <h4 className="font-semibold text-primary">Nearby places</h4>
        <Amenities assessment={assessment} />
        <h4 className="font-semibold text-primary">What may change</h4>
        {siteContext ? <DevelopmentOutlook context={siteContext} /> : <p>Development research was not run for this save.</p>}
      </ReportSection>

      <ReportSection id="risks" title="The risks" note="A missing result is not evidence the address is safe">
        <p>What could make this location a bad investment. Area-wide hazard ratings are not a clearance for this address.</p>
        {siteContext ? (
          <EnvironmentalRisks context={siteContext} />
        ) : environmental.length > 0 ? (
          <ul className="list-disc pl-5">
            {environmental.map((finding) => (
              <li key={finding.text}>{finding.text}</li>
            ))}
          </ul>
        ) : (
          <p>Hazard screening was not run for this save. That is not a finding that the address is safe.</p>
        )}
      </ReportSection>

      <ReportSection id="sources" title="Sources and methodology">
        <Sources assessment={assessment} />
        <p className="mt-2 text-sm text-outline">Decision brief {suitability.ruleVersion}. Evidence method {assessment.methodologyVersion}.</p>
      </ReportSection>
    </div>
  );
}

function BriefIntro({ suitability }: { suitability: SuitabilityResult }) {
  return (
    <div className="flex flex-col gap-1">
      <h3 className="text-xl font-bold text-primary">{suitability.statusLabel}</h3>
      <p>{suitability.statusReasons[0]}</p>
    </div>
  );
}

function Header({
  assessment,
  onShowMap,
  large = false,
}: {
  assessment: SiteAssessment;
  onShowMap?: (view: MapView) => void;
  large?: boolean;
}) {
  return (
    <header className="flex items-start justify-between gap-3">
      <div className="flex min-w-0 flex-col gap-0.5">
        <h3 className={large ? "text-lg font-bold text-primary" : "text-sm font-bold text-primary"}>
          Does this location fit your {assessment.templateLabel.toLowerCase()}?
        </h3>
        <p className="truncate text-slate">{assessment.site.label}</p>
        <p className="text-sm text-outline">Evidence retrieved {formatDateTime(assessment.computedAt)}</p>
      </div>
      {onShowMap ? (
        <button
          className="flex shrink-0 items-center gap-1 rounded-md px-1.5 py-0.5 font-semibold text-primary hover:bg-surface-container-low hover:text-sky print:hidden"
          onClick={() => onShowMap(assessmentMapView(assessment))}
          type="button"
        >
          <span className="material-symbols-outlined text-[14px]">map</span>
          View
        </button>
      ) : null}
    </header>
  );
}

function SuitabilityLists({ suitability }: { suitability: SuitabilityResult }) {
  const unknown = [...suitability.insufficient, ...suitability.validate];
  const groups = [
    ["What looks promising", suitability.positives],
    ["What concerns us", suitability.concerns],
    ["What we could not establish", unknown],
  ] as const;
  return (
    <div className="flex flex-col gap-3">
      {groups.map(([title, items]) =>
        items.length === 0 ? null : (
          <div key={title}>
            <h4 className="text-sm font-semibold text-primary">{title}</h4>
            <ul className="mt-1 flex list-disc flex-col gap-1 pl-4">
              {items.map((entry) => (
                <li key={entry.id}>
                  {entry.text} <span className="text-outline">{entry.why}</span>
                </li>
              ))}
            </ul>
          </div>
        ),
      )}
      {suitability.recommendations.length > 0 ? (
        <div>
          <h4 className="text-sm font-semibold text-primary">Before investing</h4>
          <ol className="mt-1 flex list-decimal flex-col gap-1 pl-4">
            {suitability.recommendations.map((entry) => (
              <li key={entry.id}>
                <a className="font-semibold text-primary hover:text-sky" href={`#${entry.target}`}>
                  {entry.text}
                </a>
              </li>
            ))}
          </ol>
        </div>
      ) : null}
    </div>
  );
}

function Competition({
  assessment,
  showNearest,
  onSelectPlace,
}: {
  assessment: SiteAssessment;
  showNearest: boolean;
  onSelectPlace?: (place: PlaceFocus) => void;
}) {
  return (
    <>
      <div className="overflow-x-auto">
        <BandTable groups={[assessment.direct, ...assessment.indirect]} />
      </div>
      <LowerBoundNote groups={[assessment.direct, ...assessment.indirect]} />
      {showNearest
        ? [assessment.direct, ...assessment.indirect].map((group) =>
            group.nearest.length > 0 ? (
              <NearestList group={group} key={group.key} onSelectPlace={onSelectPlace} />
            ) : null,
          )
        : null}
    </>
  );
}

function Amenities({ assessment }: { assessment: SiteAssessment }) {
  if (assessment.demand.length === 0) return <p>None defined for this business type.</p>;
  return (
    <>
      <div className="overflow-x-auto">
        <BandTable groups={assessment.demand} />
      </div>
      <LowerBoundNote groups={assessment.demand} />
      <p className="mt-1.5 text-sm text-outline">
        Listed places show what is nearby. They do not show how many customers those places send.
      </p>
    </>
  );
}

function Accessibility({ assessment }: { assessment: SiteAssessment }) {
  return (
    <>
      {assessment.travel.length === 0 ? (
        <p>No travel-time area was computed.</p>
      ) : (
        <table className="w-full text-left">
          <thead className="text-sm text-outline">
            <tr>
              <th className="py-1 font-semibold">Trip</th>
              <th className="py-1 text-right font-semibold">Area reached</th>
            </tr>
          </thead>
          <tbody className="tabular-nums">
            {assessment.travel.map((area) => (
              <tr className="border-t border-primary/6" key={area.profile}>
                <td className="py-1">
                  {area.minutes}-minute {PROFILE_LABEL[area.profile]}
                </td>
                <td className="py-1 text-right">{area.areaKm2} km²</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p className="mt-1.5">
        {assessment.transitWithinWalk !== null
          ? `${assessment.transit.completeWithinMeters !== null && assessment.transit.completeWithinMeters < 800 ? "At least " : ""}${assessment.transitWithinWalk} transit stops listed within a 10-minute walk.`
          : assessment.transit.retrieved
            ? `${bandText(assessment.transit, 1_000)} transit stops listed within 1 km (no walk area to count inside).`
            : "Transit stops could not be retrieved."}
      </p>
    </>
  );
}

function Sources({ assessment }: { assessment: SiteAssessment }) {
  const usage = sourceUsage(assessment);
  return (
    <div className="flex flex-col gap-3">
      <ul className="flex flex-col gap-3">
        {assessment.sources.map((source) => {
          const usedFor = usage.get(source.id) ?? [];
          return (
            <li className="flex flex-col gap-0.5" key={source.id}>
              <span className="font-semibold text-primary">{source.provider}</span>
              <span className="text-outline">Retrieved {formatDateTime(source.retrievedAt)}</span>
              {usedFor.length > 0 ? (
                <div>
                  Used for:
                  <ul className="list-disc pl-5">
                    {usedFor.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>
              ) : null}
              <span>Coverage: {source.coverage}</span>
              <span>Limitation: {source.limitation} Counts that reach this limit are lower bounds.</span>
              <a className="font-semibold text-primary hover:text-sky" href={source.url} rel="noreferrer" target="_blank">
                API documentation
              </a>
            </li>
          );
        })}
      </ul>
      <p className="text-sm text-outline">
        A listing is a place a source returned, not proof a business is operating or busy. Travel areas show how far a trip can reach, not how many people will make it.
      </p>
    </div>
  );
}

function BandTable({ groups }: { groups: PlaceGroup[] }) {
  if (groups.length === 0) return <p>None defined for this business type.</p>;
  return (
    <table className="w-full text-left">
      <thead className="text-sm text-outline">
        <tr>
          <th className="py-1 font-semibold">Listed places</th>
          <th className="py-1 text-right font-semibold">500 m</th>
          <th className="py-1 text-right font-semibold">1 km</th>
          <th className="py-1 text-right font-semibold">3 km</th>
          <th className="py-1 text-right font-semibold">Nearest</th>
        </tr>
      </thead>
      <tbody className="tabular-nums">
        {groups.map((group) => (
          <tr className="border-t border-primary/6" key={group.key}>
            <td className="py-1">
              {group.label}
              {group.role === "direct" ? (
                <span className="ml-1 text-xs text-outline">direct</span>
              ) : group.role === "indirect" ? (
                <span className="ml-1 text-xs text-outline">indirect</span>
              ) : null}
            </td>
            {group.retrieved ? (
              <>
                {[500, 1_000, 3_000].map((radius) => (
                  <td className="py-1 text-right" key={radius}>
                    {bandText(group, radius)}
                  </td>
                ))}
                <td className="py-1 text-right">
                  {group.nearest[0] ? formatDistance(group.nearest[0].distanceMeters) : "—"}
                </td>
              </>
            ) : (
              <td className="py-1 text-right text-outline" colSpan={4}>
                Not retrieved
              </td>
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function LowerBoundNote({ groups }: { groups: PlaceGroup[] }) {
  if (!groups.some((group) => group.capped)) return null;
  return <p className="mt-1 text-sm text-outline">≥ marks a lower bound: the listing reached its result limit.</p>;
}

function NearestList({
  group,
  onSelectPlace,
}: {
  group: PlaceGroup;
  onSelectPlace?: (place: PlaceFocus) => void;
}) {
  return (
    <div className="mt-2">
      <h5 className="text-sm font-semibold text-outline">
        Nearest {group.label.toLowerCase()} · {group.role === "indirect" ? "Similar" : "Direct"}
      </h5>
      <p className="text-sm text-outline">
        The {group.nearest.length} nearest of {observedCountText(group).toLowerCase()}. Not every retrieved listing is shown. A category is not proof of the same customer.
      </p>
      <ol className="mt-1 flex flex-col gap-0.5">
        {group.nearest.map((place) => (
          <li key={`${place.name}-${place.latitude}-${place.longitude}`}>
            {onSelectPlace ? (
              <button
                className="flex w-full items-center justify-between gap-3 rounded-md px-1 py-1 text-left hover:bg-surface-container-low"
                onClick={() => onSelectPlace({ latitude: place.latitude, longitude: place.longitude, label: place.name })}
                type="button"
              >
                <span className="truncate">{place.name}</span>
                <span className="shrink-0 tabular-nums text-outline">{formatDistance(place.distanceMeters)}</span>
              </button>
            ) : (
              <span className="flex justify-between gap-3">
                <span className="truncate">{place.name}</span>
                <span className="shrink-0 tabular-nums text-outline">{formatDistance(place.distanceMeters)}</span>
              </span>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}

function MarketBlock({ research }: { research: MarketOpportunityResearch | null }) {
  if (!research) return <p>Market conditions were not researched for this save.</p>;
  if (research.outcome === "failed") {
    return <p>Market research did not finish. That is not a finding that demand is absent.</p>;
  }
  return (
    <div className="flex flex-col gap-2">
      {research.findings.length === 0 ? <p>No reliable demand indicator was confirmed.</p> : null}
      <ul className="flex list-disc flex-col gap-1 pl-4">
        {research.findings.map((finding) => (
          <li key={finding.id}>
            {finding.finding}
            {finding.period ? ` (${finding.period})` : ""} {finding.geography ? `· ${finding.geography}` : ""}
          </li>
        ))}
      </ul>
      {research.gaps.length > 0 ? (
        <ul className="flex list-disc flex-col gap-1 pl-4 text-sm text-outline">
          {research.gaps.map((gap) => (
            <li key={gap}>{gap}</li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function researchNote(state: SuitabilityResult["research"]["demographics"]) {
  if (state === "not_performed") return "Not run";
  if (state === "failed") return "Lookup failed";
  if (state === "no_reliable_findings") return "No reliable figures";
  if (state === "older_methodology") return "Older research";
  return "Checked sources";
}

function ReportSection({
  id,
  title,
  note,
  open = false,
  children,
}: {
  id: string;
  title: string;
  note?: string;
  open?: boolean;
  children: ReactNode;
}) {
  return (
    <details className="group scroll-mt-4 border-t border-primary/8 pt-3" id={id} open={open}>
      <summary className="flex cursor-pointer list-none items-baseline justify-between gap-2 print:cursor-auto">
        <span className="flex items-center gap-1 text-sm font-bold text-primary">
          <span className="material-symbols-outlined text-[14px] group-open:rotate-90 print:hidden">chevron_right</span>
          {title}
        </span>
        {note ? <span className="text-xs font-medium text-outline">{note}</span> : null}
      </summary>
      <div className="mt-2 flex flex-col gap-2">{children}</div>
    </details>
  );
}
