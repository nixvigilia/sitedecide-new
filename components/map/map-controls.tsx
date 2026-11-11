"use client";

import { useState } from "react";

import {
  CATCHMENT_PRESETS_METERS,
  catchmentMeters,
  catchmentPresetLabel,
} from "@/lib/map/catchment";
import { addContourMinute, isPresetContourMinute, parseContourMinute } from "@/lib/map/contours";
import { formatDistance } from "@/lib/format";
import {
  CONTOUR_MINUTE_CHOICES,
  MAX_CONTOUR_COUNT,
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
  countryIsPhilippines?: boolean;
  barangaysOpen?: boolean;
  onIsochroneChange: (isochrone: Isochrone | null) => void;
  onRadiusChange: (radiusMeters: number | null) => void;
  onToggleBarangays?: () => void;
};

export function MapControls({
  view,
  isLoading,
  disabled = false,
  countryIsPhilippines = false,
  barangaysOpen = false,
  onIsochroneChange,
  onRadiusChange,
  onToggleBarangays,
}: MapControlsProps) {
  const [profileDraft, setProfileDraft] = useState<IsochroneProfile>(view.isochrone?.profile ?? "driving");
  const [customMinute, setCustomMinute] = useState("");
  const [minuteMessage, setMinuteMessage] = useState<string | null>(null);
  const [customDistance, setCustomDistance] = useState("");
  const [distanceUnit, setDistanceUnit] = useState<"m" | "km">("km");
  const [distanceMessage, setDistanceMessage] = useState<string | null>(null);
  const profile = view.isochrone?.profile ?? profileDraft;
  const selected = new Set(view.isochrone?.contoursMinutes ?? []);
  const extraMinutes = [...selected].filter((minute) => !isPresetContourMinute(minute)).sort((a, b) => a - b);
  const radius = view.radiusMeters ?? null;
  const customRadius = radius != null && !(CATCHMENT_PRESETS_METERS as readonly number[]).includes(radius);

  function applyMinutes(contoursMinutes: number[] | null) {
    onIsochroneChange(contoursMinutes && contoursMinutes.length > 0 ? { profile, contoursMinutes } : null);
  }

  function toggleMinute(minute: number) {
    if (disabled) return;
    if (selected.has(minute)) {
      const contoursMinutes = [...selected].filter((value) => value !== minute).sort((a, b) => a - b);
      applyMinutes(contoursMinutes);
      setMinuteMessage(null);
      return;
    }
    const next = addContourMinute([...selected], minute);
    if (!next) {
      setMinuteMessage(`Mapbox allows ${MAX_CONTOUR_COUNT} travel times at once.`);
      return;
    }
    setMinuteMessage(null);
    applyMinutes(next);
  }

  function addCustomMinute() {
    if (disabled) return;
    const minute = parseContourMinute(customMinute);
    if (minute == null) {
      setMinuteMessage("Use a whole number from 1 to 60 minutes.");
      return;
    }
    const next = addContourMinute([...selected], minute);
    if (!next) {
      setMinuteMessage(`Mapbox allows ${MAX_CONTOUR_COUNT} travel times at once.`);
      return;
    }
    setMinuteMessage(null);
    setCustomMinute("");
    applyMinutes(next);
  }

  function chooseRadius(meters: number) {
    if (disabled) return;
    setDistanceMessage(null);
    onRadiusChange(radius === meters ? null : meters);
  }

  function addCustomRadius() {
    if (disabled) return;
    const parsed = Number(customDistance);
    const meters = catchmentMeters(parsed, distanceUnit);
    if (meters == null) {
      setDistanceMessage("Use a distance up to 50 km.");
      return;
    }
    setDistanceMessage(null);
    setCustomDistance("");
    onRadiusChange(meters);
  }

  return (
    <div className="pointer-events-auto flex flex-col gap-2 rounded-lg border border-primary/10 bg-white/95 p-2 shadow-level-1">
      <div className="flex items-center gap-1">
        {PROFILES.map((item) => (
          <button
            className={cn(
              "rounded-md px-2 py-1 text-[11px] font-semibold",
              profile === item.id ? "bg-primary text-on-primary" : "text-slate hover:bg-surface-container-low",
              disabled && "cursor-not-allowed opacity-50 hover:bg-transparent",
            )}
            disabled={disabled}
            key={item.id}
            onClick={() => {
              if (disabled || (profile === item.id && view.isochrone)) return;
              setProfileDraft(item.id);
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
        {isLoading && !disabled ? <span className="ml-auto text-[11px] text-outline">Updating…</span> : null}
      </div>
      <div>
        <p className="px-0.5 text-[10px] font-semibold tracking-wide text-outline uppercase">Travel time</p>
        <div className="mt-1 flex flex-wrap gap-1">
          {[...CONTOUR_MINUTE_CHOICES, ...extraMinutes].map((minute) => {
            const isSelected = selected.has(minute);
            const isDisabled = !isSelected && selected.size >= MAX_CONTOUR_COUNT;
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
        <form
          className="mt-1 flex items-center gap-1"
          onSubmit={(event) => {
            event.preventDefault();
            addCustomMinute();
          }}
        >
          <input
            aria-label="Custom travel time in minutes"
            className="w-20 rounded-md border border-primary/15 bg-white px-2 py-1 text-[11px] text-primary outline-none focus:border-primary disabled:opacity-40"
            disabled={disabled || selected.size >= MAX_CONTOUR_COUNT}
            inputMode="numeric"
            max={60}
            min={1}
            onChange={(event) => setCustomMinute(event.target.value)}
            placeholder="Custom"
            type="number"
            value={customMinute}
          />
          <button
            className="rounded-md px-2 py-1 text-[11px] font-semibold text-slate hover:bg-surface-container-low disabled:cursor-not-allowed disabled:opacity-40"
            disabled={disabled || selected.size >= MAX_CONTOUR_COUNT}
            type="submit"
          >
            Add
          </button>
        </form>
        {minuteMessage ? <p className="px-0.5 pt-1 text-[11px] text-outline">{minuteMessage}</p> : null}
        {view.isochrone || minuteMessage ? null : (
          <p className="px-0.5 pt-1 text-[11px] text-outline">Select minutes to show travel time.</p>
        )}
      </div>
      <div className="border-t border-primary/8 pt-2">
        <p className="px-0.5 text-[10px] font-semibold tracking-wide text-outline uppercase">Catchment</p>
        <div className="mt-1 flex flex-wrap gap-1">
          {CATCHMENT_PRESETS_METERS.map((meters) => {
            const isSelected = radius === meters;
            return (
              <button
                aria-pressed={isSelected}
                className={cn(
                  "rounded-md px-2 py-1 text-[11px] font-semibold tabular-nums",
                  isSelected
                    ? "bg-secondary-container text-on-secondary-container"
                    : "text-slate hover:bg-surface-container-low",
                  disabled && "cursor-not-allowed opacity-40 hover:bg-transparent",
                )}
                disabled={disabled}
                key={meters}
                onClick={() => chooseRadius(meters)}
                type="button"
              >
                {catchmentPresetLabel(meters)}
              </button>
            );
          })}
          {customRadius && radius != null ? (
            <button
              aria-pressed
              className="rounded-md bg-secondary-container px-2 py-1 text-[11px] font-semibold text-on-secondary-container tabular-nums"
              disabled={disabled}
              onClick={() => onRadiusChange(null)}
              type="button"
            >
              {formatDistance(radius)}
            </button>
          ) : null}
        </div>
        <form
          className="mt-1 flex items-center gap-1"
          onSubmit={(event) => {
            event.preventDefault();
            addCustomRadius();
          }}
        >
          <input
            aria-label="Custom catchment distance"
            className="w-20 rounded-md border border-primary/15 bg-white px-2 py-1 text-[11px] text-primary outline-none focus:border-primary disabled:opacity-40"
            disabled={disabled}
            inputMode="decimal"
            min={0}
            onChange={(event) => setCustomDistance(event.target.value)}
            placeholder="Custom"
            step="any"
            type="number"
            value={customDistance}
          />
          <div className="flex overflow-hidden rounded-md border border-primary/15" role="group" aria-label="Distance unit">
            {(["m", "km"] as const).map((unit) => (
              <button
                aria-pressed={distanceUnit === unit}
                className={cn(
                  "px-1.5 py-1 text-[11px] font-semibold",
                  distanceUnit === unit ? "bg-primary text-on-primary" : "text-slate hover:bg-surface-container-low",
                )}
                disabled={disabled}
                key={unit}
                onClick={() => setDistanceUnit(unit)}
                type="button"
              >
                {unit}
              </button>
            ))}
          </div>
          <button
            className="rounded-md px-2 py-1 text-[11px] font-semibold text-slate hover:bg-surface-container-low disabled:cursor-not-allowed disabled:opacity-40"
            disabled={disabled}
            type="submit"
          >
            Set
          </button>
        </form>
        {distanceMessage ? <p className="px-0.5 pt-1 text-[11px] text-outline">{distanceMessage}</p> : null}
        {countryIsPhilippines && radius != null && onToggleBarangays ? (
          <button
            aria-pressed={barangaysOpen}
            className={cn(
              "mt-1 rounded-md px-2 py-1 text-[11px] font-semibold",
              barangaysOpen
                ? "bg-primary text-on-primary"
                : "text-slate hover:bg-surface-container-low",
              disabled && "cursor-not-allowed opacity-40",
            )}
            disabled={disabled}
            onClick={onToggleBarangays}
            type="button"
          >
            Barangays
          </button>
        ) : null}
      </div>
    </div>
  );
}
