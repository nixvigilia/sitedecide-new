/** Straight-line catchment presets, stored as meters. */
export const CATCHMENT_PRESETS_METERS = [500, 1_000, 2_000, 5_000, 10_000] as const;

/** Matches `radiusMeters` on the map view. */
export const MAX_CATCHMENT_METERS = 50_000;

export function catchmentPresetLabel(meters: number) {
  if (meters < 1_000) return `${meters} m`;
  const kilometers = meters / 1_000;
  return `${Number.isInteger(kilometers) ? kilometers : kilometers.toFixed(1)} km`;
}

/** Convert a typed distance to meters. Rejects non-positive values and anything over 50 km. */
export function catchmentMeters(value: number, unit: "m" | "km"): number | null {
  if (!Number.isFinite(value) || value <= 0) return null;
  const meters = unit === "km" ? value * 1_000 : value;
  if (meters > MAX_CATCHMENT_METERS) return null;
  return Math.round(meters);
}
