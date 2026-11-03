import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";

import { deleteAnalysis } from "@/app/actions/analysis";
import { Markdown } from "@/components/chat/markdown";
import { AnalysisMap } from "@/components/map/analysis-map";
import { MapLegend } from "@/components/map/map-legend";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { requireUser } from "@/lib/auth";
import { findAnalysisForUser } from "@/lib/data/analysis";
import { formatDate } from "@/lib/format";
import { mapViewFromAnalysis } from "@/lib/map/from-analysis";

export default function AnalysisPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<Skeleton className="m-6 h-[32rem]" />}>
      <AnalysisDetail params={params} />
    </Suspense>
  );
}

async function AnalysisDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();

  const user = await requireUser();
  const analysis = await findAnalysisForUser(id, user.id);
  if (!analysis) notFound();

  const view = mapViewFromAnalysis(analysis);

  return (
    <div className="flex h-full flex-col lg:flex-row">
      <section className="flex min-w-0 flex-col gap-5 overflow-y-auto p-6 lg:w-[42%]">
        <Link
          className="flex items-center gap-1 text-xs font-semibold text-slate hover:text-primary"
          href="/dashboard/analyses"
        >
          <span className="material-symbols-outlined text-[16px]">arrow_back</span>
          Saved analyses
        </Link>

        <div className="flex flex-col gap-1">
          <h1 className="text-xl font-bold tracking-tight text-primary">{analysis.title}</h1>
          {analysis.placeName ? <p className="text-sm text-slate">{analysis.placeName}</p> : null}
          <p className="text-xs text-outline">
            Saved {formatDate(analysis.createdAt)} · {analysis.latitude.toFixed(5)},{" "}
            {analysis.longitude.toFixed(5)}
          </p>
        </div>

        {analysis.summary ? (
          <div className="rounded-xl border border-primary/8 bg-white p-4 shadow-level-1">
            <Markdown className="text-sm leading-relaxed text-on-surface">{analysis.summary}</Markdown>
          </div>
        ) : null}

        <div className="flex flex-wrap gap-2">
          {analysis.chatId ? (
            <Button asChild>
              <Link href={`/dashboard/chat/${analysis.chatId}`}>
                <span className="material-symbols-outlined text-[18px]">forum</span>
                Open conversation
              </Link>
            </Button>
          ) : null}
          <form action={deleteAnalysis.bind(null, analysis.id)}>
            <Button type="submit" variant="outline">
              <span className="material-symbols-outlined text-[18px]">delete</span>
              Delete
            </Button>
          </form>
        </div>
      </section>

      <div className="relative min-h-[24rem] flex-1 border-t border-primary/6 lg:border-l lg:border-t-0">
        <AnalysisMap view={view} />
        <MapLegend className="absolute bottom-8 left-3" view={view} />
      </div>
    </div>
  );
}
