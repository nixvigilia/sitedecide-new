"use client";

import { useState } from "react";

import { compareSavedAnalyses } from "@/app/actions/analysis";
import { ComparisonCard } from "@/components/assessment/comparison-card";
import { AnalysisCard } from "@/components/dashboard/analysis-card";
import { AnalysisMap } from "@/components/map/analysis-map";
import { Button } from "@/components/ui/button";
import type { PlaceComparison } from "@/lib/assessment/compare";
import type { SavedAnalysisListItem } from "@/lib/data/analysis";
import type { MapView } from "@/lib/map/schema";

export function SavedAnalyses({
  analyses,
  view,
}: {
  analyses: Array<Omit<SavedAnalysisListItem, "createdAt"> & { createdAt: string }>;
  view: MapView;
}) {
  const [selected, setSelected] = useState<string[]>([]);
  const [comparison, setComparison] = useState<PlaceComparison | null>(null);
  const [pending, setPending] = useState(false);

  const selectedRows = analyses.filter((analysis) => selected.includes(analysis.id));
  const businessId = selectedRows.find((analysis) => analysis.templateId)?.templateId ?? null;

  function toggle(id: string) {
    setComparison(null);
    setSelected((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id].slice(0, 3)));
  }

  async function compare() {
    setPending(true);
    try {
      setComparison(await compareSavedAnalyses(selected));
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <div className="flex flex-col gap-3">
        <div className="rounded-xl border border-primary/8 bg-white p-4 shadow-level-1">
          <h2 className="text-sm font-semibold text-primary">Compare places</h2>
          <p className="mt-1 text-xs leading-relaxed text-slate">
            Pick two or three saved places for the same business. The comparison says what is different, in plain language.
          </p>
          <Button className="mt-3" disabled={selected.length < 2 || pending} onClick={compare} size="sm" type="button">
            {pending ? "Comparing…" : "Compare"}
          </Button>
        </div>
        {comparison?.ok === false ? (
          <p className="rounded-xl border border-primary/8 bg-white px-4 py-3 text-sm text-slate">{comparison.message}</p>
        ) : null}
        {comparison?.ok === true ? <ComparisonCard comparison={comparison} /> : null}
        <div className="grid content-start gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
          {analyses.map((analysis) => {
            const checked = selected.includes(analysis.id);
            const differentBusiness = Boolean(businessId && analysis.templateId && analysis.templateId !== businessId);
            const full = selected.length >= 3 && !checked;
            return (
              <AnalysisCard
                analysis={analysis}
                key={analysis.id}
                selection={{
                  checked,
                  disabled: !analysis.templateId || differentBusiness || full,
                  reason: !analysis.templateId
                    ? "Save a location brief before comparing this place"
                    : differentBusiness
                      ? "Pick places for the same business"
                      : full
                        ? "Compare up to three places"
                        : undefined,
                  onToggle: () => toggle(analysis.id),
                }}
              />
            );
          })}
        </div>
      </div>
      <div className="h-[28rem] overflow-hidden rounded-xl border border-primary/8 shadow-level-1 lg:sticky lg:top-0 lg:h-[calc(100dvh-10rem)]">
        <AnalysisMap view={view} />
      </div>
    </div>
  );
}
