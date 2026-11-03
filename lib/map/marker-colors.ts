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
