import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";

import { deleteAnalysis } from "@/app/actions/analysis";
import { AssessmentView } from "@/components/assessment/assessment-view";
import { PrintButton } from "@/components/assessment/print-button";
import { Markdown } from "@/components/chat/markdown";
import { AnalysisMap } from "@/components/map/analysis-map";
import { MapLegend } from "@/components/map/map-legend";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { requireUser } from "@/lib/auth";
import { findAnalysisForUser } from "@/lib/data/analysis";
import { formatDate } from "@/lib/format";
import { assessmentMapView } from "@/lib/assessment/map-view";
import { parseSiteAssessment } from "@/lib/assessment/schema";
import { mapViewFromAnalysis } from "@/lib/map/from-analysis";
import { staticMapUrl } from "@/lib/mapbox/static-map";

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
  const assessment = parseSiteAssessment(analysis.assessment);
  const publicToken = process.env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN;
  const printMap = publicToken
    ? staticMapUrl(assessment ? assessmentMapView(assessment) : view, publicToken)
    : null;

  return (
    <div className="flex h-full flex-col lg:flex-row print:block print:h-auto">
      <section className="flex min-w-0 flex-col gap-5 overflow-y-auto p-6 lg:w-[42%] print:w-full print:overflow-visible print:p-0">
        <Link
          className="flex items-center gap-1 text-xs font-semibold text-slate hover:text-primary print:hidden"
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
          <section className="flex flex-col gap-1.5 break-inside-avoid">
            <h2 className="text-[11px] font-bold tracking-widest text-outline uppercase">Summary</h2>
            <div className="rounded-xl border border-primary/8 bg-white p-4 shadow-level-1 print:border-0 print:p-0 print:shadow-none">
              <Markdown className="text-sm leading-relaxed text-on-surface">{analysis.summary}</Markdown>
            </div>
          </section>
        ) : null}

        {printMap ? (
          // eslint-disable-next-line @next/next/no-img-element -- print-only static image, not optimizable
          <img
            alt={`Map of ${analysis.placeName ?? analysis.title}`}
            className="hidden w-full rounded-lg break-inside-avoid print:block"
            src={printMap}
          />
        ) : null}

        {assessment ? (
          <div className="rounded-xl border border-primary/8 bg-white p-4 shadow-level-1 print:border-0 print:p-0 print:shadow-none">
            <AssessmentView assessment={assessment} variant="report" />
          </div>
        ) : (
          <p className="rounded-xl border border-dashed border-primary/15 bg-white p-4 text-xs text-slate">
            This analysis was saved without a structured assessment. Open the conversation, run a guided
            analysis, and save again to add one.
          </p>
        )}

        <div className="flex flex-wrap gap-2 print:hidden">
          {analysis.chatId ? (
            <Button asChild>
              <Link href={`/dashboard/chat/${analysis.chatId}`}>
                <span className="material-symbols-outlined text-[18px]">forum</span>
                Open conversation
              </Link>
            </Button>
          ) : null}
          <PrintButton />
          <form action={deleteAnalysis.bind(null, analysis.id)}>
            <Button type="submit" variant="outline">
              <span className="material-symbols-outlined text-[18px]">delete</span>
              Delete
            </Button>
          </form>
        </div>
      </section>

      <div className="relative min-h-[24rem] flex-1 border-t border-primary/6 lg:border-l lg:border-t-0 print:hidden">
        <AnalysisMap view={view} />
        <MapLegend className="absolute bottom-8 left-3" view={view} />
      </div>
    </div>
  );
}
