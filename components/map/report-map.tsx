"use client";

import { useMemo, useState } from "react";

import { AnalysisMap } from "@/components/map/analysis-map";
import { MapLegend } from "@/components/map/map-legend";
import { DEFAULT_MARKER_COLORS } from "@/lib/map/marker-colors";
import type { MapView } from "@/lib/map/schema";
import type { ContextMapLayer } from "@/lib/site-context/report";
import { cn } from "@/lib/utils";

/** Saved-report map: the stored view plus outlook and hazard layers the reader can switch on and off. */
export function ReportMap({
  view,
  layers,
  focus,
}: {
  view: MapView;
  layers: ContextMapLayer[];
  focus?: MapView["focus"];
}) {
  const [visible, setVisible] = useState(() => layers.filter((layer) => layer.defaultVisible).map((layer) => layer.key));

  const colors = useMemo(
    () => ({ ...DEFAULT_MARKER_COLORS, ...Object.fromEntries(layers.map((layer) => [layer.key, layer.color])) }),
    [layers],
  );
  const shown = useMemo<MapView>(
    () => ({
      ...view,
      focus: focus ?? view.focus,
      markers: [...view.markers, ...layers.filter((layer) => visible.includes(layer.key)).flatMap((layer) => layer.markers)],
    }),
    [focus, layers, view, visible],
  );

  return (
    <>
      <AnalysisMap markerColors={colors} view={shown} />
      <div className="absolute bottom-8 left-3 flex w-[min(16rem,calc(100%-1.5rem))] flex-col gap-2">
        {layers.length > 0 ? (
          <section
            aria-labelledby="report-layers-title"
            className="rounded-lg border border-primary/10 bg-white/95 px-2.5 py-2 text-[11px] text-slate shadow-level-1 backdrop-blur"
          >
            <h2 className="text-[11px] font-semibold text-primary" id="report-layers-title">
              Outlook and hazard layers
            </h2>
            <p className="text-[10px] leading-snug text-outline">Only records with a confirmed location are drawn.</p>
            <ul className="mt-1.5 flex flex-col gap-0.5">
              {layers.map((layer) => {
                const on = visible.includes(layer.key);
                return (
                  <li key={layer.key}>
                    <button
                      aria-checked={on}
                      className="flex w-full items-center gap-2 rounded-md px-1 py-1 text-left hover:bg-surface-container-low focus-visible:outline-2 focus-visible:outline-primary"
                      onClick={() =>
                        setVisible((current) =>
                          current.includes(layer.key) ? current.filter((key) => key !== layer.key) : [...current, layer.key],
                        )
                      }
                      role="switch"
                      type="button"
                    >
                      <span
                        className={cn("size-2.5 shrink-0 rounded-full ring-1 ring-primary/15", !on && "opacity-30")}
                        style={{ backgroundColor: layer.color }}
                      />
                      <span className={cn("min-w-0 flex-1 truncate", !on && "text-outline")}>{layer.label}</span>
                      <span className="shrink-0 tabular-nums text-outline">{layer.markers.length}</span>
                      <span className="material-symbols-outlined text-[14px] text-outline">
                        {on ? "visibility" : "visibility_off"}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ) : null}
        <MapLegend colors={colors} view={shown} />
      </div>
    </>
  );
}
