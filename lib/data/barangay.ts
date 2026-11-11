import "server-only";

import {
  distanceMeters,
  selectBarangaysInCatchment,
  type BarangayCatchment,
  type BarangayRecord,
} from "@/lib/map/barangays";
import type { Coordinates } from "@/lib/map/schema";
import type { AdminArea } from "@/lib/mapbox/search";

import { loadPhBarangayMapIndex } from "@/lib/data/ph-barangay-coordinates";

let cached: { censusYear: number; rows: BarangayRecord[] } | null = null;
let loadPromise: Promise<{ censusYear: number; rows: BarangayRecord[] }> | null = null;

async function loadPhBarangays() {
  if (cached) return cached;
  if (!loadPromise) {
    loadPromise = loadPhBarangayMapIndex().then((data) => {
      cached = data;
      return data;
    });
  }
  return loadPromise;
}

/** Clears the in-memory barangay index (Vitest only). */
export function resetPhBarangayCacheForTests() {
  cached = null;
  loadPromise = null;
}

/** Warms the barangay index from Postgres. */
export async function preloadPhBarangays() {
  return loadPhBarangays();
}

export async function findBarangaysInCatchment(
  center: Coordinates,
  radiusMeters: number,
): Promise<BarangayCatchment> {
  const data = await loadPhBarangays();
  return selectBarangaysInCatchment(data.rows, center, radiusMeters, data.censusYear);
}

function normalizePlaceName(value: string) {
  return value
    .toLowerCase()
    .replace(/\./g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function cityMatches(rowCity: string, hint: string) {
  const city = normalizePlaceName(rowCity).replace(/^city of /, "");
  const target = normalizePlaceName(hint).replace(/^city of /, "").replace(/\s+city$/, "");
  if (!city || !target) return false;
  return city.includes(target) || target.includes(city);
}

/** PSA 2024 barangay row for a Philippine pin, matched by admin or site name then nearest centroid. */
export async function resolvePhBarangay(
  center: Coordinates,
  admin: AdminArea | null,
  siteLabel?: string,
): Promise<BarangayRecord | null> {
  const data = await loadPhBarangays();
  const hints = [...(admin?.names ?? []), siteLabel?.split(",")[0]?.trim()].filter((value): value is string =>
    Boolean(value?.trim()),
  );

  for (const hint of hints) {
    const key = normalizePlaceName(hint);
    if (key.length < 3) continue;
    let matches = rowsNamed(data.rows, key);
    if (!matches.length) continue;
    if (matches.length > 1 && admin?.names.length) {
      const cityHints = admin.names.slice(1);
      const narrowed = matches.filter((row) => cityHints.some((city) => cityMatches(row.city, city)));
      if (narrowed.length) matches = narrowed;
    }
    if (matches.length === 1) return matches[0];
    if (matches.length > 1) {
      const nearest = matches
        .map((row) => ({ row, distanceMeters: distanceMeters(center, row) }))
        .sort((a, b) => a.distanceMeters - b.distanceMeters)[0];
      if (nearest && nearest.distanceMeters <= 4_000) return nearest.row;
    }
  }

  const catchment = selectBarangaysInCatchment(data.rows, center, 2_500, data.censusYear);
  const nearest = catchment.barangays[0];
  return nearest && nearest.distanceMeters <= 2_500 ? nearest : null;
}

function rowsNamed(rows: readonly BarangayRecord[], key: string) {
  return rows.filter((row) => {
    const name = normalizePlaceName(row.name);
    return name === key || name.startsWith(`${key} `) || key.startsWith(name);
  });
}
