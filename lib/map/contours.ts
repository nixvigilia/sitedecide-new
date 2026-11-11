import { CONTOUR_MINUTE_CHOICES, MAX_CONTOUR_COUNT } from "@/lib/map/schema";

/** Integer minutes Mapbox will draw. Blank or out-of-range text is rejected. */
export function parseContourMinute(value: string): number | null {
  const trimmed = value.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const minute = Number(trimmed);
  if (minute < 1 || minute > 60) return null;
  return minute;
}

/**
 * Add one travel time. An already selected minute is left as-is.
 * Returns null when the value is invalid or a fifth contour would be added.
 */
export function addContourMinute(current: readonly number[], minute: number): number[] | null {
  if (!Number.isInteger(minute) || minute < 1 || minute > 60) return null;
  if (current.includes(minute)) return [...current].sort((a, b) => a - b);
  if (current.length >= MAX_CONTOUR_COUNT) return null;
  return [...current, minute].sort((a, b) => a - b);
}

export function isPresetContourMinute(minute: number) {
  return (CONTOUR_MINUTE_CHOICES as readonly number[]).includes(minute);
}
