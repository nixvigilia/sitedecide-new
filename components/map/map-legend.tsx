"use client";

import { useState } from "react";

import { formatDistance } from "@/lib/format";
import {
  contourColor,
  DEFAULT_MARKER_COLORS,
  MARKER_COLOR_CHOICES,
  type MarkerColors,
} from "@/lib/map/marker-colors";
import { isochroneProfileLabel, markerColor, markerGroupKey, markerGroupLabel, type MapView } from "@/lib/map/schema";
import { cn } from "@/lib/utils";

export function MapLegend({
  view,
  barangay = null,
  colors = DEFAULT_MARKER_COLORS,
  contourColors = {},
  onColorChange,
  onContourColorChange,
  onRemoveKind,
  onRemoveContour,
  onRemoveRadius,
  onRenameGroup,
  hiddenNameKeys = [],
  onToggleNames,
  className,
}: {
  view: MapView;
  barangay?: {
    color: string;
    namesHidden: boolean;
    onColorChange?: (color: string) => void;
    onToggleNames?: () => void;
  } | null;
  colors?: MarkerColors;
  contourColors?: MarkerColors;
  onColorChange?: (group: string, color: string) => void;
  onContourColorChange?: (minute: number, color: string) => void;
  onRemoveKind?: (group: string) => void;
  onRemoveContour?: (minute: number) => void;
  onRemoveRadius?: () => void;
  onRenameGroup?: (group: string, label: string) => void;
  hiddenNameKeys?: string[];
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
  const radius = view.radiusMeters ?? null;
  const [openKind, setOpenKind] = useState<string | null>(null);
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  if (groups.length === 0 && contours.length === 0 && radius == null && !barangay) return null;
  const profile = view.isochrone ? isochroneProfileLabel(view.isochrone.profile) : null;
  const interactive = Boolean(
    onColorChange || onContourColorChange || onRemoveKind || onRemoveContour || onToggleNames,
  );
  const showNameColumn = Boolean(onToggleNames);
  const showRemoveColumn = Boolean(onRemoveKind);
  const rowGrid = cn(
    "grid items-center gap-x-2",
    showNameColumn && showRemoveColumn && "grid-cols-[0.875rem_minmax(0,1fr)_1.75rem_1.125rem]",
    showNameColumn && !showRemoveColumn && "grid-cols-[0.875rem_minmax(0,1fr)_1.75rem]",
    !showNameColumn && showRemoveColumn && "grid-cols-[0.875rem_minmax(0,1fr)_1.125rem]",
    !showNameColumn && !showRemoveColumn && "grid-cols-[0.625rem_minmax(0,1fr)]",
  );

  return (
    <section
      aria-labelledby="map-legend-title"
      className={cn(
        "sample-questions-scroll max-h-[min(22rem,calc(100vh-7rem))] overflow-y-scroll overscroll-contain rounded-lg border border-primary/10 bg-white/95 px-2.5 py-2 pr-1 text-[11px] text-slate shadow-level-1 backdrop-blur",
        className,
      )}
    >
      <header className="px-0.5">
        <h2 className="text-[11px] font-semibold text-primary" id="map-legend-title">
          Map legend
        </h2>
        {interactive ? (
          <p className="text-[10px] leading-snug text-outline">Control how locations appear on your map.</p>
        ) : null}
      </header>

      {contours.length > 0 ? (
        <ul className="mt-2 flex flex-col gap-0.5 rounded-md bg-sky/10 p-1">
          {contours.map((minute) => {
            const color = contourColor(minute, contours, contourColors);
            const openKey = `iso:${minute}`;
            return (
              <li className="rounded px-1 py-0.5" key={minute}>
                <div className="flex items-center gap-2">
                  {onContourColorChange ? (
                    <button
                      aria-expanded={openKind === openKey}
                      aria-label={`Change ${minute} minute ${profile} color`}
                      className={cn(
                        "size-3.5 shrink-0 rounded-sm ring-1 ring-primary/20 ring-offset-1 hover:ring-primary focus-visible:outline-2 focus-visible:outline-primary",
                        openKind === openKey && "ring-2 ring-primary",
                      )}
                      onClick={() => setOpenKind((current) => (current === openKey ? null : openKey))}
                      style={{ backgroundColor: color }}
                      title="Change contour color"
                      type="button"
                    />
                  ) : (
                    <span className="size-2.5 shrink-0 rounded-sm" style={{ backgroundColor: color }} />
                  )}
                  <span className="min-w-0 flex-1 font-medium text-on-secondary-container">
                    {minute} min {profile}
                  </span>
                  {onRemoveContour ? (
                    <button
                      aria-label={`Remove ${minute} minute ${profile}`}
                      className="rounded text-outline hover:bg-white/70 hover:text-primary focus-visible:outline-2 focus-visible:outline-primary"
                      onClick={() => onRemoveContour(minute)}
                      title={`Remove ${minute} minute ${profile}`}
                      type="button"
                    >
                      <span className="material-symbols-outlined text-[14px]">close</span>
                    </button>
                  ) : null}
                </div>
                {openKind === openKey && onContourColorChange ? (
                  <div
                    aria-label={`${minute} minute colors`}
                    className="mt-1.5 ml-5 flex flex-wrap gap-1.5"
                    role="listbox"
                  >
                    {MARKER_COLOR_CHOICES.map((choice) => (
                      <button
                        aria-label={choice}
                        aria-selected={color === choice}
                        className={cn(
                          "size-4 rounded-full border border-primary/15 focus-visible:outline-2 focus-visible:outline-primary",
                          color === choice && "ring-2 ring-primary ring-offset-1",
                        )}
                        key={choice}
                        onClick={() => {
                          onContourColorChange(minute, choice);
                          setOpenKind(null);
                        }}
                        style={{ backgroundColor: choice }}
                        title="Contour color"
                        type="button"
                      />
                    ))}
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : null}

      {radius != null ? (
        <div className={cn("flex items-center gap-2 px-1 py-1", contours.length > 0 && "mt-1")}>
          <span className="size-2.5 shrink-0 rounded-sm border border-dashed border-[#4b90b8] bg-[#4b90b8]/20" />
          <span className="min-w-0 flex-1 font-medium text-on-secondary-container">{formatDistance(radius)} catchment</span>
          {onRemoveRadius ? (
            <button
              aria-label={`Remove ${formatDistance(radius)} catchment`}
              className="rounded text-outline hover:bg-white/70 hover:text-primary focus-visible:outline-2 focus-visible:outline-primary"
              onClick={onRemoveRadius}
              title={`Remove ${formatDistance(radius)} catchment`}
              type="button"
            >
              <span className="material-symbols-outlined text-[14px]">close</span>
            </button>
          ) : null}
        </div>
      ) : null}

      {barangay ? (
        <div className={cn("px-1 py-1", (contours.length > 0 || radius != null) && "mt-1 border-t border-primary/8 pt-1.5")}>
          <div className={rowGrid}>
            {barangay.onColorChange ? (
              <button
                aria-expanded={openKind === "barangay"}
                aria-label="Change barangay pin color"
                className={cn(
                  "size-3.5 justify-self-center rounded-full ring-1 ring-primary/20 ring-offset-1 hover:ring-primary focus-visible:outline-2 focus-visible:outline-primary",
                  openKind === "barangay" && "ring-2 ring-primary",
                )}
                onClick={() => setOpenKind((current) => (current === "barangay" ? null : "barangay"))}
                style={{ backgroundColor: barangay.color }}
                title="Change pin color"
                type="button"
              />
            ) : (
              <span className="size-2.5 justify-self-center rounded-full" style={{ backgroundColor: barangay.color }} />
            )}
            <span className="min-w-0 truncate">Barangays</span>
            {barangay.onToggleNames ? (
              <button
                aria-checked={!barangay.namesHidden}
                aria-label={barangay.namesHidden ? "Show barangay names" : "Hide barangay names"}
                className="justify-self-center rounded-full focus-visible:outline-2 focus-visible:outline-primary"
                onClick={barangay.onToggleNames}
                role="switch"
                title={barangay.namesHidden ? "Show barangay names" : "Hide barangay names"}
                type="button"
              >
                <span
                  className={cn(
                    "relative block h-4 w-7 rounded-full transition-colors",
                    barangay.namesHidden ? "bg-outline/40" : "bg-primary",
                  )}
                >
                  <span
                    className={cn(
                      "absolute top-0.5 size-3 rounded-full bg-white shadow-sm transition-transform",
                      barangay.namesHidden ? "left-0.5" : "left-[calc(100%-0.875rem-2px)]",
                    )}
                  />
                </span>
              </button>
            ) : showNameColumn ? (
              <span aria-hidden className="size-3.5 justify-self-center" />
            ) : null}
            {showRemoveColumn ? <span aria-hidden className="size-3.5 justify-self-center" /> : null}
          </div>
          {openKind === "barangay" && barangay.onColorChange ? (
            <div aria-label="Barangay colors" className="mt-1.5 ml-5 flex flex-wrap gap-1.5" role="listbox">
              {["#1e2b4d", ...MARKER_COLOR_CHOICES].map((color) => (
                <button
                  aria-label={color === "#1e2b4d" ? "Dark text" : color}
                  aria-selected={barangay.color === color}
                  className={cn(
                    "size-4 rounded-full border border-primary/15 focus-visible:outline-2 focus-visible:outline-primary",
                    barangay.color === color && "ring-2 ring-primary ring-offset-1",
                  )}
                  key={color}
                  onClick={() => {
                    barangay.onColorChange?.(color);
                    setOpenKind(null);
                  }}
                  style={{ backgroundColor: color }}
                  title={color === "#1e2b4d" ? "Dark text" : "Pin color"}
                  type="button"
                />
              ))}
            </div>
          ) : null}
        </div>
      ) : null}

      {groups.length > 0 ? (
        <div className={cn((contours.length > 0 || radius != null) && "mt-2 border-t border-primary/8 pt-1.5")}>
          {showNameColumn ? (
            <div className={cn(rowGrid, "px-1 pb-0.5 text-[10px] text-outline")}>
              <span aria-hidden className="size-3.5" />
              <span>Locations</span>
              <span className="text-center">Name</span>
              {showRemoveColumn ? <span aria-hidden className="size-3.5" /> : null}
            </div>
          ) : null}
          <ul className="mt-0.5 flex flex-col">
            {groups.map((group) => {
              const namesShown = !hiddenNameKeys.includes(group.key);
              const nameLabel = namesShown ? `Hide ${group.label} name` : `Show ${group.label} name`;
              return (
                <li className="rounded-md px-1 py-1 hover:bg-surface-container-low" key={group.key}>
                  <div className={rowGrid}>
                    {onColorChange ? (
                      <button
                        aria-expanded={openKind === group.key}
                        aria-label={`Change ${group.label} pin color`}
                        className={cn(
                          "size-3.5 justify-self-center rounded-full ring-1 ring-primary/20 ring-offset-1 hover:ring-primary focus-visible:outline-2 focus-visible:outline-primary",
                          openKind === group.key && "ring-2 ring-primary",
                        )}
                        onClick={() => setOpenKind((current) => (current === group.key ? null : group.key))}
                        style={{ backgroundColor: group.color }}
                        title="Change pin color"
                        type="button"
                      />
                    ) : (
                      <span
                        className="size-2.5 justify-self-center rounded-full ring-1 ring-primary/15"
                        style={{ backgroundColor: group.color }}
                      />
                    )}
                    {onRenameGroup && group.key !== "site" && editingKey === group.key ? (
                      <input
                        aria-label={`Rename ${group.label}`}
                        autoFocus
                        className="min-w-0 rounded border border-primary/20 bg-white px-1 py-0.5 text-[11px] text-primary outline-none focus:border-primary"
                        maxLength={40}
                        onBlur={() => {
                          onRenameGroup(group.key, draft);
                          setEditingKey(null);
                        }}
                        onChange={(event) => setDraft(event.target.value)}
                        onKeyDown={(event) => {
                          if (event.key === "Enter") {
                            event.currentTarget.blur();
                          }
                          if (event.key === "Escape") {
                            setEditingKey(null);
                          }
                        }}
                        value={draft}
                      />
                    ) : onRenameGroup && group.key !== "site" ? (
                      <button
                        className="min-w-0 truncate text-left hover:underline"
                        onClick={() => {
                          setDraft(group.label);
                          setEditingKey(group.key);
                        }}
                        title="Rename"
                        type="button"
                      >
                        {group.label}
                      </button>
                    ) : (
                      <span className="min-w-0 truncate">{group.label}</span>
                    )}
                    {onToggleNames ? (
                      <button
                        aria-checked={namesShown}
                        aria-label={nameLabel}
                        className="justify-self-center rounded-full focus-visible:outline-2 focus-visible:outline-primary"
                        onClick={() => onToggleNames(group.key)}
                        role="switch"
                        title={nameLabel}
                        type="button"
                      >
                        <span
                          className={cn(
                            "relative block h-4 w-7 rounded-full transition-colors",
                            namesShown ? "bg-primary" : "bg-outline/40",
                          )}
                        >
                          <span
                            className={cn(
                              "absolute top-0.5 size-3 rounded-full bg-white shadow-sm transition-transform",
                              namesShown ? "left-[calc(100%-0.875rem-2px)]" : "left-0.5",
                            )}
                          />
                        </span>
                      </button>
                    ) : null}
                    {showRemoveColumn ? (
                      group.key !== "site" && onRemoveKind ? (
                        <button
                          aria-label={`Remove ${group.label}`}
                          className="justify-self-center rounded text-outline hover:text-primary focus-visible:outline-2 focus-visible:outline-primary"
                          onClick={() => onRemoveKind(group.key)}
                          title={`Remove ${group.label}`}
                          type="button"
                        >
                          <span className="material-symbols-outlined block text-[14px] leading-none">close</span>
                        </button>
                      ) : (
                        <span aria-hidden className="size-3.5 justify-self-center" />
                      )
                    ) : null}
                  </div>
                  {openKind === group.key && onColorChange ? (
                    <div
                      aria-label={`${group.label} colors`}
                      className="mt-1.5 ml-5 flex flex-wrap gap-1.5"
                      role="listbox"
                    >
                      {MARKER_COLOR_CHOICES.map((color) => (
                        <button
                          aria-label={color}
                          aria-selected={group.color === color}
                          className={cn(
                            "size-4 rounded-full border border-primary/15 focus-visible:outline-2 focus-visible:outline-primary",
                            group.color === color && "ring-2 ring-primary ring-offset-1",
                          )}
                          key={color}
                          onClick={() => {
                            onColorChange(group.key, color);
                            setOpenKind(null);
                          }}
                          style={{ backgroundColor: color }}
                          title="Pin color"
                          type="button"
                        />
                      ))}
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
