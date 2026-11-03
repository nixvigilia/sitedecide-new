import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { AnalysisCard } from "@/components/dashboard/analysis-card";
import { AnalysisMap } from "@/components/map/analysis-map";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { requireUser } from "@/lib/auth";
import { findAnalysesByUserId } from "@/lib/data/analysis";
import { mapViewFromAnalyses } from "@/lib/map/from-analysis";

export const metadata: Metadata = {
  title: "Saved analyses - SiteDecide",
};

export default function AnalysesPage() {
  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-8 sm:px-6">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-primary">Saved analyses</h1>
            <p className="text-sm text-slate">Locations you have evaluated with the assistant.</p>
          </div>
          <Button asChild variant="outline">
            <Link href="/dashboard/chat">
              <span className="material-symbols-outlined text-[18px]">add</span>
              New analysis
            </Link>
          </Button>
        </div>
        <Suspense fallback={<Skeleton className="h-[28rem] w-full" />}>
          <AnalysesContent />
        </Suspense>
      </div>
    </div>
  );
}

async function AnalysesContent() {
  const user = await requireUser();
  const analyses = await findAnalysesByUserId(user.id, 100);
  const view = mapViewFromAnalyses(analyses);

  if (!view) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-primary/15 bg-white p-10 text-center text-sm text-slate">
        <span className="material-symbols-outlined text-[28px] text-sky">bookmarks</span>
        <p>
          Nothing saved yet. In a chat, ask the assistant to save an analysis and
          it will show up here.
        </p>
      </div>
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <div className="grid content-start gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
        {analyses.map((analysis) => (
          <AnalysisCard analysis={analysis} key={analysis.id} />
        ))}
      </div>
      <div className="h-[28rem] overflow-hidden rounded-xl border border-primary/8 shadow-level-1 lg:sticky lg:top-0 lg:h-[calc(100dvh-10rem)]">
        <AnalysisMap view={view} />
      </div>
    </div>
  );
}
