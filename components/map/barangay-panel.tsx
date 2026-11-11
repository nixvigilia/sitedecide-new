"use client";

import { formatDistance } from "@/lib/format";
import type { BarangayCatchment } from "@/lib/map/barangays";
import { formatBarangayCatchmentLine } from "@/lib/map/barangays";
import { cn } from "@/lib/utils";

const populationFormat = new Intl.NumberFormat("en");

export function BarangayPanel({
  summary,
  isLoading,
  failed,
  onClose,
  onSelect,
  className,
}: {
  summary: BarangayCatchment | null;
  isLoading: boolean;
  failed: boolean;
  onClose: () => void;
  onSelect: (latitude: number, longitude: number) => void;
  className?: string;
}) {
  return (
    <section
      aria-labelledby="barangay-panel-title"
      className={cn(
        "flex max-h-[min(32rem,calc(100%-5rem))] w-72 flex-col overflow-hidden rounded-lg border border-primary/10 bg-white/95 text-[11px] text-slate shadow-level-1 backdrop-blur",
        className,
      )}
    >
      <header className="flex items-start justify-between gap-2 border-b border-primary/8 px-2.5 py-2">
        <div>
          <h2 className="text-[11px] font-semibold text-primary" id="barangay-panel-title">
            Barangays
          </h2>
          <p className="mt-0.5 text-[10px] leading-snug text-outline">
            {summary && summary.count > 0
              ? formatBarangayCatchmentLine(summary)
              : "Published population of each whole barangay whose center is inside the circle."}
          </p>
        </div>
        <button
          aria-label="Close barangays"
          className="rounded text-outline hover:text-primary"
          onClick={onClose}
          type="button"
        >
          <span className="material-symbols-outlined text-[16px]">close</span>
        </button>
      </header>
      <div className="sample-questions-scroll min-h-0 flex-1 overflow-y-scroll overscroll-contain pr-1">
        {isLoading ? (
          <p className="flex items-center gap-2 px-2.5 py-3 font-semibold text-primary" role="status">
            <span className="size-3.5 shrink-0 animate-spin rounded-full border-2 border-primary/20 border-t-primary" />
            Loading barangays…
          </p>
        ) : null}
        {failed ? <p className="px-2.5 py-2 text-outline">Could not load barangays for this circle.</p> : null}
        {!isLoading && !failed && summary && summary.count === 0 ? (
          <p className="px-2.5 py-2 text-outline">No barangay centers fall inside this circle.</p>
        ) : null}
        {summary && summary.count > 0 ? (
          <ul>
            {summary.barangays.map((barangay) => (
              <li key={barangay.psgc}>
                <button
                  className="flex w-full items-start justify-between gap-2 px-2.5 py-1.5 text-left hover:bg-surface-container-low"
                  onClick={() => onSelect(barangay.latitude, barangay.longitude)}
                  type="button"
                >
                  <span className="min-w-0">
                    <span className="block truncate font-semibold text-primary">{barangay.name}</span>
                    <span className="block truncate text-outline">
                      {barangay.city}
                      {barangay.province ? ` · ${barangay.province}` : ""}
                    </span>
                  </span>
                  <span className="shrink-0 text-right tabular-nums">
                    <span className="block font-semibold text-primary">
                      {populationFormat.format(barangay.population)}
                    </span>
                    <span className="block text-outline">{formatDistance(barangay.distanceMeters)}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </section>
  );
}
