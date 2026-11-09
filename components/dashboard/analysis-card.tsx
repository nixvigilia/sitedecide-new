import Link from "next/link";

import type { AnalysisSummary } from "@/lib/data/analysis";
import { formatDate } from "@/lib/format";

export function AnalysisCard({
  analysis,
  selection,
}: {
  analysis: AnalysisSummary | (Omit<AnalysisSummary, "createdAt" | "assessmentStatus"> & {
    createdAt: Date | string;
    assessmentStatus: AnalysisSummary["assessmentStatus"];
    templateLabel?: string | null;
    statusLabel?: string | null;
  });
  selection?: { checked: boolean; disabled: boolean; reason?: string; onToggle: () => void };
}) {
  const status = analysis.assessmentStatus;
  const templateLabel = "templateLabel" in analysis ? analysis.templateLabel : null;
  const statusLabel = "statusLabel" in analysis ? analysis.statusLabel : null;
  return (
    <div className="relative rounded-[1.5rem] bg-white p-1 shadow-[0_10px_35px_rgba(0,0,0,0.04)] transition-shadow hover:shadow-[0_16px_40px_rgba(15,23,42,0.08)]">
      <Link className="flex flex-col gap-2 p-4 pr-10" href={`/dashboard/analyses/${analysis.id}`}>
        <h3 className="text-[15px] leading-6 font-bold text-[#0f172a]">{analysis.title}</h3>
        {analysis.placeName ? <p className="truncate text-[12px] leading-[18px] text-[#475569]">{analysis.placeName}</p> : null}
        {analysis.summary ? <p className="line-clamp-2 text-[12px] leading-[18px] text-[#475569]">{analysis.summary}</p> : null}
        <div className="flex flex-wrap items-center gap-1.5">
          {templateLabel ? (
            <span className="rounded-full bg-[#f1f5f9] px-2.5 py-0.5 text-[11px] leading-[14px] font-semibold text-[#475569]">
              {templateLabel}
            </span>
          ) : null}
          {statusLabel ? (
            <span className="rounded-full bg-[#e8eeff] px-2.5 py-0.5 text-[11px] leading-[14px] font-semibold text-[#1d3bbd]">
              {statusLabel}
            </span>
          ) : status?.hasBrief ? (
            <span className="rounded-full bg-[#e8eeff] px-2.5 py-0.5 text-[11px] leading-[14px] font-semibold text-[#1d3bbd]">
              Location brief
            </span>
          ) : (
            <span className="rounded-full bg-[#f1f5f9] px-2.5 py-0.5 text-[11px] leading-[14px] font-semibold text-[#475569]">
              No brief yet
            </span>
          )}
        </div>
        <p className="mt-auto text-[11px] text-outline">
          Saved {formatDate(analysis.createdAt)}
          {status ? ` · Data retrieved ${formatDate(status.computedAt)}` : null}
        </p>
      </Link>
      {selection ? (
        <input
          aria-label={`Compare ${analysis.title}`}
          checked={selection.checked}
          className="absolute top-4 right-4 size-4 accent-sky"
          disabled={selection.disabled}
          onChange={selection.onToggle}
          title={selection.reason}
          type="checkbox"
        />
      ) : (
        <span className="material-symbols-outlined pointer-events-none absolute top-5 right-5 text-[18px] text-[#3b66f5]">
          location_on
        </span>
      )}
    </div>
  );
}
