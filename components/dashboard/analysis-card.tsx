import Link from "next/link";

import type { AnalysisSummary } from "@/lib/data/analysis";
import { formatDate } from "@/lib/format";

export function AnalysisCard({ analysis }: { analysis: AnalysisSummary }) {
  const status = analysis.assessmentStatus;
  return (
    <Link
      className="flex flex-col gap-2 rounded-xl border border-primary/8 bg-white p-4 shadow-level-1 transition-colors hover:border-sky/40"
      href={`/dashboard/analyses/${analysis.id}`}
    >
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-sm font-semibold text-primary">{analysis.title}</h3>
        <span className="material-symbols-outlined text-[18px] text-sky">location_on</span>
      </div>
      {analysis.placeName ? (
        <p className="truncate text-xs text-slate">{analysis.placeName}</p>
      ) : null}
      {analysis.summary ? (
        <p className="line-clamp-2 text-xs text-slate">{analysis.summary}</p>
      ) : null}
      <div className="flex flex-wrap items-center gap-1.5">
        {status && status.scored.length > 0 ? (
          <span className="rounded bg-secondary-fixed px-1.5 py-0.5 text-[10px] font-semibold text-on-secondary-fixed-variant">
            Assessed: {status.scored.join(", ")}
          </span>
        ) : (
          <span className="rounded bg-surface-container px-1.5 py-0.5 text-[10px] font-semibold text-outline">
            Not assessed
          </span>
        )}
        {status && status.insufficientCount > 0 ? (
          <span className="text-[10px] text-outline">{status.insufficientCount} need more data</span>
        ) : null}
      </div>
      <p className="mt-auto text-[11px] text-outline">
        Saved {formatDate(analysis.createdAt)}
        {status ? ` · Data retrieved ${formatDate(status.computedAt)}` : null}
      </p>
    </Link>
  );
}
