"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";

import { AssessmentView } from "@/components/assessment/assessment-view";
import { ChartToolResult } from "@/components/charts/chart-tool-result";

import type { SiteDecideUIMessage } from "@/lib/ai/types";
import type { MapView } from "@/lib/map/schema";
import { formatDistance } from "@/lib/format";

type Part = SiteDecideUIMessage["parts"][number];
type ToolPart = Extract<Part, { type: `tool-${string}` }>;

export function isToolPart(part: Part): part is ToolPart {
  return part.type.startsWith("tool-");
}

const TOOL_LABELS: Record<ToolPart["type"], { icon: string; running: string }> = {
  "tool-assessSite": { icon: "fact_check", running: "Assessing the site" },
  "tool-geocodePlace": { icon: "location_on", running: "Looking up the location" },
  "tool-findNearbyPlaces": { icon: "storefront", running: "Scanning nearby places" },
  "tool-showChart": { icon: "bar_chart", running: "Preparing the chart" },
  "tool-showOnMap": { icon: "map", running: "Preparing the map" },
  "tool-findSavedAnalysesNearby": { icon: "bookmarks", running: "Checking your saved analyses" },
  "tool-saveAnalysis": { icon: "bookmark_add", running: "Saving the analysis" },
  "tool-webSearch": { icon: "travel_explore", running: "Searching public sources" },
};

type ToolPartViewProps = {
  part: ToolPart;
  onShowMap?: (view: MapView) => void;
};

export function ToolPartView({ part, onShowMap }: ToolPartViewProps) {
  const label = TOOL_LABELS[part.type];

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
      return <AssessmentView assessment={part.output} onShowMap={onShowMap} />;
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
    case "tool-saveAnalysis":
      return (
        <ToolCard icon="bookmark_added" tone="success">
          Saved{" "}
          <Link className="font-semibold underline-offset-2 hover:underline" href={part.output.url}>
            {part.output.title}
          </Link>{" "}
          to your analyses.
        </ToolCard>
      );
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
