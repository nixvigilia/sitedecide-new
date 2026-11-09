import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";

import { AnalysisWorkspace } from "@/components/assessment/analysis-workspace";
import { Skeleton } from "@/components/ui/skeleton";
import { parseMarketOpportunityResearch } from "@/lib/ai/schemas/market-opportunity";
import { parseDemographicsResearch } from "@/lib/ai/schemas/research-finding";
import { assessmentMapView } from "@/lib/assessment/map-view";
import { parseSiteAssessment } from "@/lib/assessment/schema";
import { requireUser } from "@/lib/auth";
import { findAnalysisForUser } from "@/lib/data/analysis";
import { mapViewFromAnalysis } from "@/lib/map/from-analysis";
import { staticMapUrl } from "@/lib/mapbox/static-map";
import { parseSiteContext } from "@/lib/site-context/schema";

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
  const siteContext = parseSiteContext(analysis.siteContext);
  const publicToken = process.env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN;
  const printMap = publicToken ? staticMapUrl(assessment ? assessmentMapView(assessment) : view, publicToken) : null;

  return (
    <AnalysisWorkspace
      analysis={{
        id: analysis.id,
        title: analysis.title,
        placeName: analysis.placeName,
        createdAt: analysis.createdAt,
        latitude: analysis.latitude,
        longitude: analysis.longitude,
        chatId: analysis.chatId,
      }}
      assessment={assessment}
      fallbackView={view}
      marketContext={parseMarketOpportunityResearch(analysis.marketContext)}
      printMap={printMap}
      researchContext={parseDemographicsResearch(analysis.researchContext)}
      siteContext={siteContext}
    />
  );
}
