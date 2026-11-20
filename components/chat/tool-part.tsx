"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";

import { AssessmentView } from "@/components/assessment/assessment-view";
import { ComparisonCard } from "@/components/assessment/comparison-card";
import { PeopleResearch } from "@/components/assessment/research-context-view";
import { ChartToolResult } from "@/components/charts/chart-tool-result";

import { marketLookupFailed } from "@/lib/ai/schemas/market-opportunity";
import { demographicsLookupFailed, type DemographicsResearch } from "@/lib/ai/schemas/research-finding";
import type { SiteDecideUIMessage } from "@/lib/ai/types";
import type { MapView } from "@/lib/map/schema";
import { formatDistance } from "@/lib/format";
import { siteContextLayers, STATUS_LABEL } from "@/lib/site-context/report";

type Part = SiteDecideUIMessage["parts"][number];
type ToolPart = Extract<Part, { type: `tool-${string}` }>;

export function isToolPart(part: Part): part is ToolPart {
  return Object.hasOwn(TOOL_LABELS, part.type);
}

function toolDisplay(type: ToolPart["type"]) {
  return TOOL_LABELS[type];
}

const TOOL_LABELS: Record<ToolPart["type"], { icon: string; running: string }> = {
  "tool-assessSite": { icon: "fact_check", running: "Gathering location evidence" },
  "tool-geocodePlace": { icon: "location_on", running: "Looking up the location" },
  "tool-findNearbyPlaces": { icon: "storefront", running: "Scanning nearby places" },
  "tool-showChart": { icon: "bar_chart", running: "Preparing the chart" },
  "tool-showOnMap": { icon: "map", running: "Preparing the map" },
  "tool-showBarangays": { icon: "map", running: "Placing barangays on the map" },
  "tool-compareSavedPlaces": { icon: "compare_arrows", running: "Comparing saved places" },
  "tool-findSavedAnalysesNearby": { icon: "bookmarks", running: "Checking your saved analyses" },
  "tool-saveAnalysis": { icon: "bookmark_add", running: "Saving the analysis" },
  "tool-webSearch": { icon: "travel_explore", running: "Searching public sources" },
  "tool-researchSiteContext": { icon: "construction", running: "Checking nearby developments and hazards" },
  "tool-addCitedDevelopment": { icon: "fact_check", running: "Checking the source" },
  "tool-researchDemographics": { icon: "groups", running: "Checking published population figures" },
  "tool-researchMarketOpportunity": { icon: "storefront", running: "Checking demand indicators" },
  "tool-readSuitability": { icon: "fact_check", running: "Reading the location brief" },
};

type ToolPartViewProps = {
  part: ToolPart;
  onShowMap?: (view: MapView) => void;
  researchContext?: DemographicsResearch | null;
};

export function researchInMessage(message: SiteDecideUIMessage): DemographicsResearch | null {
  for (const part of message.parts) {
    if (!isToolPart(part) || part.type !== "tool-researchDemographics" || part.state !== "output-available") {
      continue;
    }
    return part.output;
  }
  return null;
}

export function ToolPartView({ part, onShowMap, researchContext = null }: ToolPartViewProps) {
  const label = toolDisplay(part.type);

  if (part.state === "output-error") {
    return (
      <ToolCard icon="error" tone="error">
        {part.errorText || "The tool call failed."}
      </ToolCard>
    );
  }

  if (part.state !== "output-available") {
    return (
      <ToolCard icon={label.icon} tone="pending">
        {label.running}…
      </ToolCard>
    );
  }

  switch (part.type) {
    case "tool-assessSite":
      return (
        <AssessmentView assessment={part.output} onShowMap={onShowMap} researchContext={researchContext} />
      );
    case "tool-geocodePlace": {
      const [first, ...rest] = part.output.results;
      if (!first) {
        return <ToolCard icon="location_off">No match for “{part.output.query}”.</ToolCard>;
      }
      return (
        <ToolCard icon={label.icon}>
          <span className="font-semibold text-primary">{first.fullAddress ?? first.name}</span>
          {rest.length > 0 ? (
            <span className="text-outline"> · {rest.length} other matches</span>
          ) : null}
        </ToolCard>
      );
    }
    case "tool-findNearbyPlaces": {
      const { places, category, center } = part.output;
      const view: MapView = {
        title: `${category} nearby`,
        center,
        zoom: 14,
        markers: [
          ...places.map((place) => ({
            latitude: place.latitude,
            longitude: place.longitude,
            label: place.name,
            kind: "poi" as const,
            group: category
              .split(/[_-]+/)
              .filter(Boolean)
              .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
              .join(" "),
          })),
        ],
      };
      return (
        <ToolCard action={onShowMap ? () => onShowMap(view) : undefined} icon={label.icon}>
          <span className="font-semibold text-primary">
            {places.length} {category} result{places.length === 1 ? "" : "s"}
          </span>
          {places.length > 0 ? (
            <PlaceMenu
              items={places.map((place) => ({
                key: `${place.name}-${place.latitude}-${place.longitude}`,
                label: place.name,
                detail: formatDistance(place.distanceMeters),
                latitude: place.latitude,
                longitude: place.longitude,
              }))}
              defaultOpen
              onPick={
                onShowMap
                  ? (item) =>
                      onShowMap({
                        ...view,
                        focus: { latitude: item.latitude, longitude: item.longitude, label: item.label },
                      })
                  : undefined
              }
            />
          ) : null}
        </ToolCard>
      );
    }
    case "tool-showChart":
      return (
        <ToolCard icon={label.icon}>
          <ChartToolResult spec={part.output} />
        </ToolCard>
      );
    case "tool-showBarangays":
      return (
        <ToolCard action={onShowMap ? () => onShowMap(part.output.mapView) : undefined} icon={label.icon}>
          <span className="font-semibold text-primary">
            {part.output.count === 0
              ? "No barangay centers in this circle."
              : `${part.output.count} barangay${part.output.count === 1 ? "" : "s"} in the circle`}
          </span>
        </ToolCard>
      );
    case "tool-showOnMap":
      return (
        <ToolCard
          action={
            onShowMap
              ? () => {
                  const next = { ...part.output };
                  delete next.focus;
                  onShowMap(next);
                }
              : undefined
          }
          icon={label.icon}
        >
          <span className="font-semibold text-primary">
            {part.output.title ?? "Map view"}
          </span>
          <span className="text-outline"> · {part.output.markers.length} markers</span>
          {part.output.markers.length > 0 ? (
            <PlaceMenu
              items={part.output.markers.map((marker, index) => ({
                key: `${marker.kind}-${marker.label}-${index}`,
                label: marker.label,
                detail: marker.kind,
                latitude: marker.latitude,
                longitude: marker.longitude,
              }))}
              onPick={
                onShowMap
                  ? (item) =>
                      onShowMap({
                        ...part.output,
                        focus: { latitude: item.latitude, longitude: item.longitude, label: item.label },
                      })
                  : undefined
              }
            />
          ) : null}
        </ToolCard>
      );
    case "tool-compareSavedPlaces": {
      const { comparison, mapView } = part.output;
      if (!comparison.ok) {
        return <ToolCard icon={label.icon}>{comparison.message}</ToolCard>;
      }
      return (
        <div className="flex flex-col gap-2">
          <ComparisonCard comparison={comparison} />
          {mapView && onShowMap ? (
            <button
              className="flex w-fit items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-semibold text-primary hover:bg-white hover:text-sky"
              onClick={() => onShowMap(mapView)}
              type="button"
            >
              <span className="material-symbols-outlined text-[14px]">map</span>
              Show these places
            </button>
          ) : null}
        </div>
      );
    }
    case "tool-findSavedAnalysesNearby": {
      const { analyses, radiusMeters } = part.output;
      return (
        <ToolCard icon={label.icon}>
          <span className="font-semibold text-primary">
            {analyses.length} saved analys{analyses.length === 1 ? "is" : "es"} within{" "}
            {formatDistance(radiusMeters)}
          </span>
          {analyses.length > 0 ? (
            <ul className="mt-1.5 flex flex-col gap-0.5">
              {analyses.map((analysis) => (
                <li className="flex justify-between gap-3" key={analysis.id}>
                  <Link
                    className="truncate text-primary hover:text-sky"
                    href={`/dashboard/analyses/${analysis.id}`}
                  >
                    {analysis.title}
                  </Link>
                  <span className="shrink-0 tabular-nums text-outline">
                    {formatDistance(analysis.distanceMeters)}
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
        </ToolCard>
      );
    }
    case "tool-webSearch": {
      const count = (part.output.sources ?? []).filter((source) => source.type === "url").length;
      return (
        <ToolCard icon={label.icon}>
          <span className="font-semibold text-primary">
            {count > 0 ? `Found ${count} source${count === 1 ? "" : "s"}` : "Searched public sources"}
          </span>
        </ToolCard>
      );
    }
    case "tool-researchSiteContext": {
      const context = part.output;
      const upcoming = context.developments.filter((development) => development.outlook === "upcoming").length;
      const unverified = context.developments.filter((development) => development.outlook === "needs_verification").length;
      const elevated = context.hazards.filter((hazard) => /^(high|medium)$/i.test(hazard.classification));
      const markers = siteContextLayers(context)
        .filter((layer) => layer.defaultVisible)
        .flatMap((layer) => layer.markers);
      const view: MapView = {
        title: "Nearby developments",
        center: { latitude: context.site.latitude, longitude: context.site.longitude },
        zoom: 13,
        markers: [
          { latitude: context.site.latitude, longitude: context.site.longitude, label: context.site.label, kind: "site" },
          ...markers,
        ],
      };
      return (
        <ToolCard action={onShowMap && markers.length > 0 ? () => onShowMap(view) : undefined} icon={label.icon}>
          <span className="font-semibold text-primary">
            {upcoming} upcoming project{upcoming === 1 ? "" : "s"}
            {unverified > 0 ? `, ${unverified} to verify` : ""}
          </span>
          <span className="text-outline">
            {" "}
            · {elevated.length > 0 ? `${elevated.length} hazards rated medium or high` : "no hazards rated medium or high"}
          </span>
          <p className="mt-0.5 text-[11px] text-outline">Saved with the analysis.</p>
        </ToolCard>
      );
    }
    case "tool-addCitedDevelopment": {
      const { added, rejected, adjustments } = part.output;
      if (!added) {
        return (
          <ToolCard icon="report">
            <span className="font-semibold text-primary">Project not added.</span> {rejected}
          </ToolCard>
        );
      }
      return (
        <ToolCard icon={label.icon}>
          <span className="font-semibold text-primary">{added.name}</span>
          <span className="text-outline"> · {STATUS_LABEL[added.status]}</span>
          {adjustments.length > 0 ? (
            <ul className="mt-1 list-disc pl-4 text-[11px] text-outline">
              {adjustments.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          ) : null}
        </ToolCard>
      );
    }
    case "tool-researchMarketOpportunity": {
      const research = part.output;
      if (!research) return <ToolCard icon={label.icon}>No market result.</ToolCard>;
      const failed = marketLookupFailed(research);
      return (
        <ToolCard icon={label.icon}>
          <span className="font-semibold text-primary">
            {failed ? "Market lookup did not finish." : research.findings.length === 0 ? "No demand indicator was confirmed." : "Demand indicators"}
          </span>
          <ul className="mt-1 list-disc pl-4 text-[11px] text-outline">
            {(research.findings.length > 0 ? research.findings.slice(0, 3).map((finding) => finding.finding) : research.gaps.slice(0, 3)).map(
              (line) => (
                <li key={line}>{line}</li>
              ),
            )}
          </ul>
        </ToolCard>
      );
    }
    case "tool-readSuitability": {
      const suitability = part.output;
      if (!suitability) return <ToolCard icon={label.icon}>Suitability is not available yet.</ToolCard>;
      return (
        <ToolCard icon={label.icon}>
          <span className="font-semibold text-primary">{suitability.statusLabel}.</span> {suitability.statusReasons[0]}
        </ToolCard>
      );
    }
    case "tool-researchDemographics": {
      const research = part.output;
      if (!research) return <ToolCard icon={label.icon}>No demographic result.</ToolCard>;
      if (research.findings.length === 0) {
        const failed = demographicsLookupFailed(research);
        return (
          <ToolCard icon={label.icon}>
            <span className="font-semibold text-primary">
              {failed ? "Demographics lookup did not finish." : "No published figures could be confirmed."}
            </span>
            <p className="mt-0.5 text-[11px] text-outline">
              {failed
                ? "The search for this target location did not return figures. Ask again to retry."
                : "No published figure was confirmed for this place."}
            </p>
            {research.gaps.length > 0 ? (
              <ul className="mt-1 list-disc pl-4 text-[11px] text-outline">
                {research.gaps.slice(0, 3).map((gap) => (
                  <li key={gap}>{gap}</li>
                ))}
              </ul>
            ) : null}
          </ToolCard>
        );
      }
      return (
        <ToolCard icon={label.icon}>
          <PeopleResearch compact research={research} />
          <p className="mt-1 text-[11px] text-outline">Saved with the analysis.</p>
        </ToolCard>
      );
    }
    case "tool-saveAnalysis": {
      const savedUrl = part.output.url;
      const canOpen = savedUrl.startsWith("/dashboard/analyses/");
      return (
        <ToolCard icon="bookmark_added" tone="success">
          <p className="font-semibold text-primary">
            {part.output.overwritten ? "Updated" : "Saved"} “{part.output.title}”
          </p>
          {canOpen ? (
            <Link
              className="mt-1.5 inline-flex max-w-full items-center rounded-md bg-white px-2.5 py-1.5 font-mono text-[11px] font-semibold text-primary shadow-level-1 hover:text-sky"
              href={savedUrl}
            >
              <span className="truncate">Saved at {savedUrl}</span>
            </Link>
          ) : (
            <p className="mt-1 break-all font-mono text-[11px]">Saved at {savedUrl}</p>
          )}
        </ToolCard>
      );
    }
    default: {
      const _exhaustive: never = part;
      return _exhaustive;
    }
  }
}

type PlaceItem = {
  key: string;
  label: string;
  detail?: string;
  latitude: number;
  longitude: number;
};

function PlaceMenu({
  items,
  onPick,
  defaultOpen = false,
}: {
  items: PlaceItem[];
  onPick?: (item: PlaceItem) => void;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const [activeKey, setActiveKey] = useState<string | null>(null);

  return (
    <div className="mt-1.5">
      <button
        aria-expanded={open}
        className="flex items-center gap-1 font-semibold text-primary hover:text-sky"
        onClick={() => setOpen((current) => !current)}
        type="button"
      >
        <span className="material-symbols-outlined text-[14px]">
          {open ? "expand_less" : "expand_more"}
        </span>
        {open ? "Hide places" : "Choose a place"}
      </button>
      {open ? (
        <ul className="mt-1 flex max-h-52 flex-col gap-0.5 overflow-y-auto text-slate">
          {items.map((item) => (
            <li key={item.key}>
              <button
                className={`flex w-full items-center justify-between gap-3 rounded-md px-1.5 py-1 text-left hover:bg-white ${
                  activeKey === item.key ? "bg-white text-primary" : ""
                }`}
                onClick={() => {
                  setActiveKey(item.key);
                  onPick?.(item);
                }}
                type="button"
              >
                <span className="truncate">{item.label}</span>
                {item.detail ? (
                  <span className="shrink-0 tabular-nums text-outline">{item.detail}</span>
                ) : null}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

type ToolCardProps = {
  icon: string;
  tone?: "default" | "pending" | "success" | "error";
  action?: () => void;
  children: ReactNode;
};

const TONES = {
  default: "border-primary/8 bg-surface-container-low/70 text-slate",
  pending: "border-primary/8 bg-surface-container-low/70 text-slate animate-pulse",
  success: "border-sage/20 bg-[rgba(91,142,125,0.12)] text-sage-strong",
  error: "border-error/20 bg-error-container/50 text-on-error-container",
};

function ToolCard({ icon, tone = "default", action, children }: ToolCardProps) {
  return (
    <div className={`flex items-start gap-2.5 rounded-lg border px-3 py-2 text-xs ${TONES[tone]}`}>
      <span className="material-symbols-outlined mt-px text-[16px] text-sky">{icon}</span>
      <div className="min-w-0 flex-1">{children}</div>
      {action ? (
        <button
          className="flex shrink-0 items-center gap-1 rounded-md px-1.5 py-0.5 font-semibold text-primary hover:bg-white hover:text-sky"
          onClick={action}
          type="button"
        >
          <span className="material-symbols-outlined text-[14px]">map</span>
          View
        </button>
      ) : null}
    </div>
  );
}
