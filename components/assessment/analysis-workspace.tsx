"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import { AssessmentView, type PlaceFocus } from "@/components/assessment/assessment-view";
import { DeleteAnalysisButton } from "@/components/assessment/delete-analysis-button";
import { PrintButton } from "@/components/assessment/print-button";
import { DevelopmentOutlook, EnvironmentalRisks } from "@/components/assessment/site-context-view";
import { ReportMap } from "@/components/map/report-map";
import { Button } from "@/components/ui/button";
import type { MarketOpportunityResearch } from "@/lib/ai/schemas/market-opportunity";
import type { DemographicsResearch } from "@/lib/ai/schemas/research-finding";
import { assessmentMapView } from "@/lib/assessment/map-view";
import type { SiteAssessment } from "@/lib/assessment/schema";
import { formatDate } from "@/lib/format";
import type { MapView } from "@/lib/map/schema";
import { siteContextLayers } from "@/lib/site-context/report";
import type { SiteContext } from "@/lib/site-context/schema";

type Filter = "all" | "direct" | "indirect" | "nearby";

export function AnalysisWorkspace({
  analysis,
  assessment,
  siteContext,
  researchContext,
  marketContext,
  fallbackView,
  printMap,
}: {
  analysis: { id: string; title: string; placeName: string | null; createdAt: Date; latitude: number; longitude: number; chatId: string | null };
  assessment: SiteAssessment | null;
  siteContext: SiteContext | null;
  researchContext: DemographicsResearch | null;
  marketContext: MarketOpportunityResearch | null;
  fallbackView: MapView;
  printMap: string | null;
}) {
  const [filter, setFilter] = useState<Filter>("all");
  const [focus, setFocus] = useState<MapView["focus"]>();
  const [profile, setProfile] = useState(assessment?.travel[0]?.profile ?? "walking");
  const layers = siteContext ? siteContextLayers(siteContext) : [];
  const view = useMemo(() => {
    if (!assessment) return fallbackView;
    const base = assessmentMapView(assessment);
    const directLabel = assessment.direct.label.slice(0, 40);
    const markers = base.markers.filter((marker) => {
      if (marker.kind === "site") return true;
      if (filter === "direct") return marker.kind === "competitor" && marker.group === directLabel;
      if (filter === "indirect") return marker.kind === "competitor" && marker.group !== directLabel;
      if (filter === "nearby") return marker.kind === "poi";
      return true;
    });
    const travel = assessment.travel.find((area) => area.profile === profile) ?? assessment.travel[0];
    return {
      ...base,
      markers,
      isochrone: travel ? { profile: travel.profile, contoursMinutes: [travel.minutes] } : base.isochrone,
    };
  }, [assessment, fallbackView, filter, profile]);

  function selectPlace(place: PlaceFocus) {
    setFocus({ latitude: place.latitude, longitude: place.longitude, label: place.label });
  }

  return (
    <div className="flex h-full flex-col lg:flex-row print:block print:h-auto">
      <section className="flex min-w-0 flex-col gap-5 overflow-y-auto p-4 sm:p-6 lg:w-[46%] print:w-full print:overflow-visible print:p-0">
        <Link className="flex items-center gap-1 text-xs font-semibold text-slate hover:text-primary print:hidden" href="/dashboard/analyses">
          <span className="material-symbols-outlined text-[16px]">arrow_back</span>
          Saved analyses
        </Link>
        <div className="flex flex-col gap-1">
          <h1 className="text-xl font-bold tracking-tight text-primary">{analysis.title}</h1>
          {analysis.placeName ? <p className="text-sm text-slate">{analysis.placeName}</p> : null}
          <p className="text-xs text-outline">
            Saved {formatDate(analysis.createdAt)} · {analysis.latitude.toFixed(5)}, {analysis.longitude.toFixed(5)}
          </p>
        </div>
        {printMap ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img alt={`Map of ${analysis.placeName ?? analysis.title}`} className="hidden w-full rounded-lg print:block" src={printMap} />
        ) : null}
        {assessment ? (
          <div className="flex flex-wrap gap-1 print:hidden" id="access">
            {(["all", "direct", "indirect", "nearby"] as const).map((item) => (
              <button
                className={`rounded-full px-2.5 py-1 text-xs font-semibold ${filter === item ? "bg-primary text-white" : "bg-surface-container text-primary"}`}
                key={item}
                onClick={() => setFilter(item)}
                type="button"
              >
                {item === "all" ? "All places" : item === "direct" ? "Direct" : item === "indirect" ? "Indirect" : "Other places"}
              </button>
            ))}
            {assessment.travel.map((area) => (
              <button
                className={`rounded-full px-2.5 py-1 text-xs font-semibold ${profile === area.profile ? "bg-primary text-white" : "bg-surface-container text-primary"}`}
                key={area.profile}
                onClick={() => setProfile(area.profile)}
                type="button"
              >
                {area.minutes}-min {area.profile}
              </button>
            ))}
          </div>
        ) : null}
        {assessment ? (
          <div className="rounded-xl border border-primary/8 bg-white p-4 shadow-level-1 print:border-0 print:p-0 print:shadow-none">
            <AssessmentView
              assessment={assessment}
              marketContext={marketContext}
              onSelectPlace={selectPlace}
              researchContext={researchContext}
              siteContext={siteContext}
              variant="report"
            />
          </div>
        ) : siteContext ? (
          <div className="flex flex-col gap-4 rounded-xl border border-primary/8 bg-white p-4 text-sm text-slate shadow-level-1">
            <DevelopmentOutlook context={siteContext} />
            <EnvironmentalRisks context={siteContext} />
          </div>
        ) : (
          <p className="rounded-xl border border-dashed border-primary/15 bg-white p-4 text-sm text-slate">
            This analysis was saved without a structured assessment. Open the conversation, run a guided analysis, and save again to add one.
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
          <DeleteAnalysisButton analysisId={analysis.id} />
        </div>
      </section>
      <div className="relative min-h-[24rem] flex-1 border-t border-primary/6 lg:min-h-0 lg:border-l lg:border-t-0 print:hidden">
        <ReportMap focus={focus} layers={layers} view={view} />
      </div>
    </div>
  );
}
