import type { ExpressionSpecification } from "mapbox-gl";

import type { MapMarker } from "@/lib/map/schema";

export const MARKER_COLOR_CHOICES = [
  "#e11d2e",
  "#f97316",
  "#eab308",
  "#16a34a",
  "#0891b2",
  "#2563eb",
  "#7c3aed",
  "#db2777",
] as const;

export const DEFAULT_MARKER_COLORS: Record<MapMarker["kind"], string> = {
  site: "#e11d2e",
  competitor: "#f97316",
  poi: "#2563eb",
  saved: "#7c3aed",
};

export type MarkerColors = Record<string, string>;

/** Shorter travel times use the darker end so nested rings stay distinct. */
export const DEFAULT_CONTOUR_COLORS = ["#1e2b4d", "#1d4ed8", "#0891b2", "#4b90b8"] as const;

export function contourColor(minute: number, minutes: number[], colors: MarkerColors) {
  const chosen = colors[String(minute)];
  if (chosen) return chosen;
  const index = [...minutes].sort((a, b) => a - b).indexOf(minute);
  return DEFAULT_CONTOUR_COLORS[Math.max(0, index) % DEFAULT_CONTOUR_COLORS.length];
}

/** Mapbox match expression: one color per contour minute. */
export function contourColorExpression(minutes: number[], colors: MarkerColors) {
  const pairs = minutes.flatMap((minute) => [minute, contourColor(minute, minutes, colors)]);
  return ["match", ["get", "contour"], ...pairs, DEFAULT_CONTOUR_COLORS[0]] as ExpressionSpecification;
}
