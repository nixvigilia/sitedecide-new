"use client";

import { useEffect, useState } from "react";

import {
  CONTOUR_MINUTE_CHOICES,
  type Isochrone,
  type IsochroneProfile,
  type MapView,
} from "@/lib/map/schema";
import { cn } from "@/lib/utils";

const PROFILES: { id: IsochroneProfile; label: string }[] = [
  { id: "driving", label: "Drive" },
  { id: "walking", label: "Walk" },
  { id: "cycling", label: "Cycle" },
];

type MapControlsProps = {
  view: MapView;
  isLoading: boolean;
  disabled?: boolean;
  onIsochroneChange: (isochrone: Isochrone | null) => void;
};

export function MapControls({ view, isLoading, disabled = false, onIsochroneChange }: MapControlsProps) {
  const [profile, setProfile] = useState<IsochroneProfile>(view.isochrone?.profile ?? "driving");
  const selected = new Set(view.isochrone?.contoursMinutes ?? []);

  useEffect(() => {
    if (view.isochrone) setProfile(view.isochrone.profile);
  }, [view.isochrone]);

  function toggleMinute(minute: number) {
    if (disabled) return;
    const next = new Set(selected);
    if (next.has(minute)) {
      next.delete(minute);
    } else if (next.size >= 4) {
      return;
    } else {
      next.add(minute);
    }
    const contoursMinutes = [...next].sort((a, b) => a - b);
    onIsochroneChange(contoursMinutes.length === 0 ? null : { profile, contoursMinutes });
  }

  return (
    <div className="pointer-events-auto flex flex-col gap-2 rounded-lg border border-primary/10 bg-white/95 p-2 shadow-level-1">
        <div className="flex items-center gap-1">
          {PROFILES.map((item) => (
            <button
              className={cn(
                "rounded-md px-2 py-1 text-[11px] font-semibold",
                profile === item.id
                  ? "bg-primary text-on-primary"
                  : "text-slate hover:bg-surface-container-low",
                disabled && "cursor-not-allowed opacity-50 hover:bg-transparent",
              )}
              disabled={disabled}
              key={item.id}
              onClick={() => {
                if (disabled || (profile === item.id && view.isochrone)) return;
                setProfile(item.id);
                if (!view.isochrone) return;
                onIsochroneChange({
                  profile: item.id,
                  contoursMinutes: view.isochrone.contoursMinutes,
                });
              }}
              type="button"
            >
              {item.label}
            </button>
          ))}
          {isLoading && !disabled ? (
            <span className="ml-auto text-[11px] text-outline">Updating…</span>
          ) : null}
        </div>
        <div className="flex flex-wrap gap-1">
          {CONTOUR_MINUTE_CHOICES.map((minute) => {
            const isSelected = selected.has(minute);
            const isDisabled = !isSelected && selected.size >= 4;
            return (
              <button
                aria-pressed={isSelected}
                className={cn(
                  "rounded-md px-2 py-1 text-[11px] font-semibold tabular-nums",
                  isSelected
                    ? "bg-secondary-container text-on-secondary-container"
                    : "text-slate hover:bg-surface-container-low",
                  (disabled || isDisabled) && "cursor-not-allowed opacity-40 hover:bg-transparent",
                )}
                disabled={disabled || isDisabled}
                key={minute}
                onClick={() => toggleMinute(minute)}
                type="button"
              >
                {minute} min
              </button>
            );
          })}
        </div>
        {view.isochrone ? null : (
          <p className="px-0.5 text-[11px] text-outline">Select minutes to show travel time.</p>
        )}
    </div>
  );
}
