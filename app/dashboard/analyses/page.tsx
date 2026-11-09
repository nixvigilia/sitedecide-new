import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { SavedAnalyses } from "@/components/assessment/saved-analyses";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { requireUser } from "@/lib/auth";
import { listSavedAnalyses } from "@/lib/data/analysis";
import { mapViewFromAnalyses } from "@/lib/map/from-analysis";

export const metadata: Metadata = {
  title: "Saved analyses - SiteDecide",
};

export default function AnalysesPage() {
  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-8 sm:px-6">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-[11px] leading-[14px] font-bold tracking-[0.14em] text-[#64748b] uppercase">Saved places</p>
            <h1 className="mt-1 text-[28px] leading-9 font-bold tracking-tight text-[#0f172a]">Saved analyses</h1>
            <p className="mt-1 text-[14px] leading-[22px] text-[#475569]">Locations you have evaluated with the assistant.</p>
          </div>
          <Button
            asChild
            className="rounded-full bg-[#3b66f5] text-white hover:bg-[#254be3]"
          >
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
  const analyses = await listSavedAnalyses(user.id, 100);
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
    <SavedAnalyses
      analyses={analyses.map((analysis) => ({ ...analysis, createdAt: analysis.createdAt.toISOString() }))}
      view={view}
    />
  );
}
