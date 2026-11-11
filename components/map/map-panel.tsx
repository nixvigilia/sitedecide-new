"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";

import { DEFAULT_MARKER_COLORS, type MarkerColors } from "@/lib/map/marker-colors";

import { SiteSetup, type PlaceResult } from "@/components/chat/site-setup";
import type { OperatingModel } from "@/lib/assessment/operating-model";
import type { BusinessCategoryId } from "@/lib/map/categories";
import { findBusinessCategory } from "@/lib/map/categories";
import type { IsoCountryCode } from "@/lib/map/countries";
import { useMediaQuery } from "@/lib/hooks/use-media-query";
import type { MapView } from "@/lib/map/schema";
import { cn } from "@/lib/utils";

const AnalysisMap = dynamic(
  () => import("@/components/map/analysis-map").then((module) => module.AnalysisMap),
  { ssr: false, loading: () => <MapSurfacePlaceholder /> },
);

function MapSurfacePlaceholder() {
  return <div aria-hidden className="absolute inset-0 bg-surface-container-low" />;
}

type MapPanelProps = {
  view: MapView;
  isOpen: boolean;
  /** Remounts the map when the chat session changes (avoids stale hook state after hot reload). */
  mapInstanceKey?: string;
  searchCountry: IsoCountryCode | null;
  businessCategory: BusinessCategoryId | null;
  operatingModel?: OperatingModel | null;
  onOperatingModelChange?: (model: OperatingModel) => void;
  onClose: () => void;
  onViewChange?: (view: MapView) => void;
  onSearchCountryChange: (code: IsoCountryCode) => void;
  onBusinessCategoryChange: (id: BusinessCategoryId) => void;
  onPlace: (place: PlaceResult) => void;
  onAsk?: (question: string) => void;
  askEnabled?: boolean;
  /** Blocks location and travel-time edits while a reply is generating. */
  editsLocked?: boolean;
};

/** Side panel on large screens; a full-screen overlay on small screens when opened. */
export function MapPanel({
  view,
  isOpen,
  mapInstanceKey = "map",
  searchCountry,
  businessCategory,
  operatingModel = null,
  onOperatingModelChange,
  onClose,
  onViewChange,
  onSearchCountryChange,
  onBusinessCategoryChange,
  onPlace,
  onAsk,
  askEnabled = true,
  editsLocked = false,
}: MapPanelProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [mapWidth, setMapWidth] = useState(62);
  const asideRef = useRef<HTMLDivElement>(null);
  const [markerColors, setMarkerColors] = useState<MarkerColors>(DEFAULT_MARKER_COLORS);
  const [contourColors, setContourColors] = useState<MarkerColors>({});
  const isLargeScreen = useMediaQuery("(min-width: 1024px)");
  const mountMap = isLargeScreen || isOpen;
  const business = findBusinessCategory(businessCategory);

  useEffect(() => {
    if (editsLocked) setIsEditing(false);
  }, [editsLocked]);

  function choosePlace(place: PlaceResult) {
    onPlace(place);
    setIsEditing(false);
  }

  function startResize(event: ReactPointerEvent<HTMLButtonElement>) {
    if (!isLargeScreen) return;
    const parent = asideRef.current?.parentElement;
    if (!parent) return;
    event.preventDefault();
    const bounds = parent.getBoundingClientRect();
    const handle = event.currentTarget;
    handle.setPointerCapture(event.pointerId);

    function move(pointer: PointerEvent) {
      const percent = ((bounds.right - pointer.clientX) / bounds.width) * 100;
      setMapWidth(Math.min(78, Math.max(34, percent)));
    }

    function stop() {
      handle.removeEventListener("pointermove", move);
      handle.removeEventListener("pointerup", stop);
      handle.removeEventListener("pointercancel", stop);
    }

    handle.addEventListener("pointermove", move);
    handle.addEventListener("pointerup", stop);
    handle.addEventListener("pointercancel", stop);
  }

  return (
    <div
      className={cn(
        "min-h-0 min-w-0 lg:relative lg:flex lg:min-w-[18rem] lg:max-w-[78%]",
        isOpen ? "flex max-lg:flex-1" : "hidden lg:flex",
      )}
      ref={asideRef}
      style={isLargeScreen ? { width: `${mapWidth}%` } : undefined}
    >
      <button
        aria-label="Drag to resize the map"
        className="absolute top-1/2 left-0 z-30 hidden -translate-x-[calc(50%+0.3125rem)] -translate-y-1/2 cursor-col-resize touch-none text-[#64748b] lg:block"
        onPointerDown={startResize}
        title="Drag to resize the map"
        type="button"
      >
        <span className="material-symbols-outlined text-[18px]">drag_indicator</span>
      </button>
      <aside className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-white max-lg:rounded-none max-lg:shadow-none lg:rounded-[1.75rem] lg:shadow-[0_10px_35px_rgba(0,0,0,0.04)]">
      <div className="flex h-12 shrink-0 items-center justify-between gap-3 border-b border-primary/6 px-4">
        <div className="flex min-w-0 items-center gap-2">
          <span className="material-symbols-outlined text-[18px] text-sky">map</span>
          <p className="truncate text-sm font-semibold text-primary">
            {view.title ?? "Map"}
            {business ? <span className="font-normal text-slate"> · {business.label}</span> : null}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {onViewChange ? (
            <button
              className="flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold text-primary hover:bg-surface-container-low hover:text-sky disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:bg-transparent disabled:hover:text-primary"
              disabled={editsLocked}
              onClick={() => {
                if (!editsLocked) setIsEditing(true);
              }}
              type="button"
            >
              <span className="material-symbols-outlined text-[16px]">edit_location</span>
              Change
            </button>
          ) : null}
          <button
            aria-label="Back to chat"
            className="inline-flex h-8 items-center gap-1 rounded-md px-2 text-xs font-semibold text-primary hover:bg-surface-container-low lg:hidden"
            onClick={onClose}
            type="button"
          >
            <span className="material-symbols-outlined text-[18px]">forum</span>
            Chat
          </button>
        </div>
      </div>
      <div className="relative min-h-0 flex-1">
        {mountMap ? (
          <AnalysisMap
            askEnabled={askEnabled}
            businessCategory={businessCategory}
            key={mapInstanceKey}
            contourColors={contourColors}
            editsLocked={editsLocked}
            markerColors={markerColors}
            onAsk={onAsk}
            onContourColorChange={(minute, color) =>
              setContourColors((current) => ({ ...current, [String(minute)]: color }))
            }
            onMarkerColorChange={(kind, color) => setMarkerColors((current) => ({ ...current, [kind]: color }))}
            onViewChange={onViewChange}
            searchCountry={searchCountry}
            view={view}
          />
        ) : (
          <MapSurfacePlaceholder />
        )}
        {isEditing && onViewChange && !editsLocked ? (
          <div className="absolute inset-0 z-20 flex items-start justify-center bg-primary/25 p-4 pt-16 backdrop-blur-[2px]">
            <div
              className="w-full max-w-sm rounded-xl border border-primary/10 bg-white p-4 shadow-level-2"
              role="dialog"
              aria-labelledby="site-setup-title"
            >
              <div className="mb-3 flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-sm font-semibold text-primary" id="site-setup-title">
                    Target location
                  </h2>
                  <p className="mt-0.5 text-xs text-slate">
                    Update the country, business type, or place. You can also drag the site pin on the map.
                  </p>
                </div>
                <button
                  aria-label="Close"
                  className="flex size-8 shrink-0 items-center justify-center rounded-md text-outline hover:bg-surface-container-low hover:text-primary"
                  onClick={() => setIsEditing(false)}
                  type="button"
                >
                  <span className="material-symbols-outlined text-[18px]">close</span>
                </button>
              </div>
              <SiteSetup
                businessCategory={businessCategory}
                country={searchCountry}
                onOperatingModelChange={onOperatingModelChange}
                operatingModel={operatingModel}
                onBusinessCategoryChange={onBusinessCategoryChange}
                onCountryChange={onSearchCountryChange}
                onPlace={choosePlace}
                proximity={view.center}
                resultsPlacement="below"
              />
            </div>
          </div>
        ) : null}
      </div>
    </aside>
    </div>
  );
}
