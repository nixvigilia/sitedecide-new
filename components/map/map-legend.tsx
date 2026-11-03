"use client";

import { useState } from "react";

import { DEFAULT_MARKER_COLORS, MARKER_COLOR_CHOICES, type MarkerColors } from "@/lib/map/marker-colors";
import { isochroneProfileLabel, markerColor, markerGroupKey, markerGroupLabel, type MapView } from "@/lib/map/schema";
import { cn } from "@/lib/utils";

export function MapLegend({
  view,
  colors = DEFAULT_MARKER_COLORS,
  onColorChange,
  onRemoveKind,
  onRemoveContour,
  namedKinds = [],
  onToggleNames,
  className,
}: {
  view: MapView;
  colors?: MarkerColors;
  onColorChange?: (group: string, color: string) => void;
  onRemoveKind?: (group: string) => void;
  onRemoveContour?: (minute: number) => void;
  namedKinds?: string[];
  onToggleNames?: (group: string) => void;
  className?: string;
}) {
  const groups = view.markers.reduce<{ key: string; label: string; color: string }[]>((rows, marker) => {
    const key = markerGroupKey(marker);
    if (rows.some((row) => row.key === key)) return rows;
    rows.push({ key, label: markerGroupLabel(marker), color: markerColor(marker, colors) });
    return rows;
  }, []);
  const contours = [...(view.isochrone?.contoursMinutes ?? [])].sort((a, b) => a - b);
  const [openKind, setOpenKind] = useState<string | null>(null);
  if (groups.length === 0 && contours.length === 0) return null;
  const profile = view.isochrone ? isochroneProfileLabel(view.isochrone.profile) : null;

  return (
    <ul
      className={cn(
        "flex flex-col gap-1 rounded-lg border border-primary/8 bg-white/95 px-3 py-2 text-[11px] text-slate shadow-level-1 backdrop-blur",
        className,
      )}
    >
      {contours.map((minute) => (
        <li className="flex items-center gap-2" key={minute}>
          <span className="size-2.5 rounded-sm bg-sky/70" />
          <span className="min-w-0 flex-1">
            {minute} min {profile}
          </span>
          {onRemoveContour ? (
            <button
              aria-label={`Remove ${minute} minute ${profile}`}
              className="text-outline hover:text-primary"
              onClick={() => onRemoveContour(minute)}
              type="button"
            >
              <span className="material-symbols-outlined text-[14px]">close</span>
            </button>
          ) : null}
        </li>
      ))}
      {groups.map((group) => (
        <li className="relative" key={group.key}>
          <div className="flex items-center gap-2">
          <button
            aria-expanded={openKind === group.key}
            aria-label={`Choose color for ${group.label}`}
            className="flex min-w-0 flex-1 items-center gap-2 rounded-md py-0.5 text-left hover:text-primary"
            onClick={() => {
              if (!onColorChange) return;
              setOpenKind((current) => (current === group.key ? null : group.key));
            }}
            type="button"
          >
            <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: group.color }} />
            {group.label}
          </button>
          {onToggleNames ? (
            <button
              aria-pressed={namedKinds.includes(group.key)}
              aria-label={namedKinds.includes(group.key) ? `Hide ${group.label} names` : `Show ${group.label} names`}
              className={cn(
                "flex shrink-0 items-center gap-0.5 text-outline hover:text-primary",
                namedKinds.includes(group.key) && "text-primary",
              )}
              onClick={() => onToggleNames(group.key)}
              type="button"
            >
              <span className="material-symbols-outlined text-[14px]">label</span>
              Names
            </button>
          ) : null}
          {onRemoveKind && group.key !== "site" ? (
            <button
              aria-label={`Remove ${group.label}`}
              className="text-outline hover:text-primary"
              onClick={() => onRemoveKind(group.key)}
              type="button"
            >
              <span className="material-symbols-outlined text-[14px]">close</span>
            </button>
          ) : null}
          </div>
          {openKind === group.key ? (
            <div className="mt-1 flex gap-1" role="listbox" aria-label={`${group.label} colors`}>
              {MARKER_COLOR_CHOICES.map((color) => (
                <button
                  aria-label={color}
                  aria-selected={group.color === color}
                  className={cn(
                    "size-4 rounded-full border border-primary/15",
                    group.color === color && "ring-2 ring-primary ring-offset-1",
                  )}
                  key={color}
                  onClick={() => {
                    onColorChange?.(group.key, color);
                    setOpenKind(null);
                  }}
                  style={{ backgroundColor: color }}
                  type="button"
                />
              ))}
            </div>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
