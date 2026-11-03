"use client";

import type { ReactNode } from "react";

import { ChartView } from "@/components/charts/chart-view";
import { assessmentChartSpec, assessmentMapView } from "@/lib/assessment/map-view";
import type {
  AssessmentDimension,
  AssessmentFinding,
  EvidenceKind,
  PlaceGroup,
  SiteAssessment,
} from "@/lib/assessment/schema";
import { formatDateTime, formatDistance } from "@/lib/format";
import type { MapView } from "@/lib/map/schema";
import { cn } from "@/lib/utils";

type Variant = "card" | "report";

const EVIDENCE: Record<EvidenceKind, { label: string; className: string }> = {
  verified: { label: "Verified", className: "bg-tertiary-container text-on-tertiary-container" },
  estimated: { label: "Estimated", className: "bg-secondary-fixed text-on-secondary-fixed-variant" },
  interpretation: { label: "Interpretation", className: "bg-primary-fixed text-on-primary-fixed-variant" },
  insufficient: { label: "Insufficient data", className: "bg-surface-container text-outline" },
};

const FINDING_KIND: Record<AssessmentFinding["kind"], { title: string; icon: string; className: string }> = {
  strength: { title: "Strengths", icon: "thumb_up", className: "text-sage-strong" },
  risk: { title: "Risks", icon: "warning", className: "text-on-error-container" },
  gap: { title: "Gaps to check", icon: "help", className: "text-outline" },
};

const PROFILE_LABEL = { walking: "Walk", driving: "Drive", cycling: "Bike ride" } as const;

export function AssessmentView({
  assessment,
  variant = "card",
  onShowMap,
}: {
  assessment: SiteAssessment;
  variant?: Variant;
  onShowMap?: (view: MapView) => void;
}) {
  const isReport = variant === "report";
  const chart = assessmentChartSpec(assessment);

  return (
    <div
      className={cn(
        "flex flex-col gap-4 text-xs text-slate",
        !isReport && "rounded-xl border border-primary/8 bg-white p-4 shadow-level-1",
      )}
    >
      <header className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-0.5">
          <h3 className="text-sm font-bold text-primary">
            Location assessment · {assessment.templateLabel}
          </h3>
          <p className="truncate text-slate">{assessment.site.label}</p>
          <p className="text-[11px] text-outline">
            Data retrieved {formatDateTime(assessment.computedAt)} · Method {assessment.methodologyVersion}
          </p>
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

      <Section title="Dimensions">
        <ul className="flex flex-col gap-2.5">
          {assessment.dimensions.map((dimension) => (
            <DimensionRow dimension={dimension} expanded={isReport} key={dimension.id} />
          ))}
        </ul>
        <p className="mt-2 text-[11px] text-outline">
          No overall score is shown while some dimensions cannot be measured.
        </p>
      </Section>

      <Findings findings={assessment.findings} />

      {isReport ? (
        <Metrics assessment={assessment} chart={chart} showNearest />
      ) : (
        <details className="group rounded-lg border border-primary/8 bg-surface-container-low/60 px-3 py-2">
          <summary className="flex cursor-pointer list-none items-center gap-1 font-semibold text-primary">
            <span className="material-symbols-outlined text-[14px] group-open:rotate-90">chevron_right</span>
            Metrics and sources
          </summary>
          <div className="mt-3">
            <Metrics assessment={assessment} chart={chart} showNearest={false} />
          </div>
        </details>
      )}
    </div>
  );
}

function Metrics({
  assessment,
  chart,
  showNearest,
}: {
  assessment: SiteAssessment;
  chart: ReturnType<typeof assessmentChartSpec>;
  showNearest: boolean;
}) {
  return (
    <div className="flex flex-col gap-4">
      <Section title="Competition">
        <BandTable groups={[assessment.direct, ...assessment.indirect]} />
        {showNearest && assessment.direct.nearest.length > 0 ? (
          <NearestList group={assessment.direct} />
        ) : null}
      </Section>

      <Section title="Demand generators">
        <BandTable groups={assessment.demand} />
      </Section>

      <Section title="Accessibility">
        {assessment.travel.length === 0 ? (
          <p>No travel-time area was computed.</p>
        ) : (
          <table className="w-full text-left">
            <thead className="text-[11px] text-outline">
              <tr>
                <th className="py-1 font-semibold">Mode</th>
                <th className="py-1 text-right font-semibold">Reach</th>
                <th className="py-1 text-right font-semibold">Of open circle</th>
                <th className="py-1 text-right font-semibold">Score</th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {assessment.travel.map((area) => (
                <tr className="border-t border-primary/6" key={area.profile}>
                  <td className="py-1">
                    {area.minutes}-minute {PROFILE_LABEL[area.profile].toLowerCase()}
                  </td>
                  <td className="py-1 text-right">{area.areaKm2} km²</td>
                  <td className="py-1 text-right">{Math.round(area.reachRatio * 100)}%</td>
                  <td className="py-1 text-right">{area.score}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <p className="mt-1.5">
          {assessment.transitWithinWalk !== null
            ? `${assessment.transitWithinWalk} transit stops listed within a 10-minute walk.`
            : assessment.transit.retrieved
              ? `${bandText(assessment.transit, 1_000)} transit stops listed within 1 km (no walk area to count inside).`
              : "Transit stops could not be retrieved."}
        </p>
      </Section>

      {chart ? (
        <Section title="Counts chart">
          <ChartView spec={chart} />
          <p className="text-[11px] text-outline">Same counts as the tables above. Capped counts are lower bounds.</p>
        </Section>
      ) : null}

      <Section title="Sources">
        <ul className="flex flex-col gap-2">
          {assessment.sources.map((source) => (
            <li className="flex flex-col gap-0.5" key={source.id}>
              <a
                className="font-semibold text-primary hover:text-sky"
                href={source.url}
                rel="noreferrer"
                target="_blank"
              >
                {source.provider}
              </a>
              <span>Retrieved {formatDateTime(source.retrievedAt)}</span>
              <span>Coverage: {source.coverage}</span>
              <span>Limitation: {source.limitation}</span>
            </li>
          ))}
        </ul>
      </Section>
    </div>
  );
}

function DimensionRow({ dimension, expanded }: { dimension: AssessmentDimension; expanded: boolean }) {
  const evidence = EVIDENCE[dimension.status];
  const details = (
    <div className="mt-1.5 flex flex-col gap-1 text-[11px]">
      {dimension.reason ? <p>{dimension.reason}</p> : null}
      {dimension.inputs.length > 0 ? (
        <ul className="list-disc pl-4">
          {dimension.inputs.map((input) => (
            <li key={input}>{input}</li>
          ))}
        </ul>
      ) : null}
      <p className="text-outline">Method: {dimension.method}</p>
    </div>
  );

  return (
    <li className="flex flex-col gap-1">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 font-semibold text-primary">
          {dimension.label}
          {dimension.relevance === "core" ? (
            <span className="text-[10px] font-medium text-outline">Core for this business</span>
          ) : null}
        </span>
        <span className="flex items-center gap-1.5">
          <span className={cn("rounded px-1.5 py-0.5 text-[10px] font-semibold", evidence.className)}>
            {evidence.label}
          </span>
          {dimension.score !== null ? (
            <span className="font-bold tabular-nums text-primary">{dimension.score}/100</span>
          ) : null}
        </span>
      </div>
      {dimension.score !== null ? (
        <div className="flex items-center gap-2">
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-container">
            <div className="h-full rounded-full bg-sky" style={{ width: `${dimension.score}%` }} />
          </div>
          {dimension.confidence ? (
            <span className="shrink-0 text-[10px] text-outline">{dimension.confidence} confidence</span>
          ) : null}
        </div>
      ) : (
        <p className="text-[11px]">{dimension.reason}</p>
      )}
      {expanded ? (
        details
      ) : dimension.inputs.length > 0 ? (
        <details>
          <summary className="cursor-pointer text-[11px] font-semibold text-outline hover:text-primary">
            How this was scored
          </summary>
          {details}
        </details>
      ) : null}
    </li>
  );
}

function Findings({ findings }: { findings: AssessmentFinding[] }) {
  const kinds = (["strength", "risk", "gap"] as const).filter((kind) =>
    findings.some((finding) => finding.kind === kind),
  );
  if (kinds.length === 0) return null;
  return (
    <Section title="Key findings" note="Interpretation of the metrics, not measurements">
      <div className="flex flex-col gap-2.5">
        {kinds.map((kind) => (
          <div key={kind}>
            <h5 className={cn("flex items-center gap-1 font-semibold", FINDING_KIND[kind].className)}>
              <span className="material-symbols-outlined text-[14px]">{FINDING_KIND[kind].icon}</span>
              {FINDING_KIND[kind].title}
            </h5>
            <ul className="mt-0.5 list-disc pl-5">
              {findings
                .filter((finding) => finding.kind === kind)
                .map((finding) => (
                  <li key={finding.text}>{finding.text}</li>
                ))}
            </ul>
          </div>
        ))}
      </div>
    </Section>
  );
}

function BandTable({ groups }: { groups: PlaceGroup[] }) {
  if (groups.length === 0) return <p>None defined for this business type.</p>;
  return (
    <table className="w-full text-left">
      <thead className="text-[11px] text-outline">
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
                <span className="ml-1 text-[10px] text-outline">direct</span>
              ) : group.role === "indirect" ? (
                <span className="ml-1 text-[10px] text-outline">indirect</span>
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

function NearestList({ group }: { group: PlaceGroup }) {
  return (
    <div className="mt-2">
      <h5 className="text-[11px] font-semibold text-outline">Nearest {group.label.toLowerCase()}</h5>
      <ol className="mt-1 flex flex-col gap-0.5">
        {group.nearest.map((place) => (
          <li className="flex justify-between gap-3" key={`${place.name}-${place.latitude}-${place.longitude}`}>
            <span className="truncate">{place.name}</span>
            <span className="shrink-0 tabular-nums text-outline">{formatDistance(place.distanceMeters)}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

function bandText(group: PlaceGroup, radius: number) {
  const band = group.bands.find((item) => item.radiusMeters === radius);
  if (!band) return "—";
  return band.atLeast ? `≥${band.count}` : String(band.count);
}

function Section({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section className="break-inside-avoid">
      <h4 className="mb-1.5 flex items-baseline justify-between gap-2 text-[11px] font-bold tracking-widest text-outline uppercase">
        {title}
        {note ? <span className="text-[10px] font-medium tracking-normal normal-case">{note}</span> : null}
      </h4>
      {children}
    </section>
  );
}
