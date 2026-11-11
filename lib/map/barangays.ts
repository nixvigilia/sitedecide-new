import type { Coordinates } from "@/lib/map/schema";

export type BarangayRecord = {
  psgc: string;
  name: string;
  city: string;
  province: string;
  latitude: number;
  longitude: number;
  population: number;
};

export type BarangayHit = BarangayRecord & { distanceMeters: number };

export type BarangayCatchment = {
  censusYear: number;
  count: number;
  population: number;
  barangays: BarangayHit[];
};

export function distanceMeters(from: Coordinates, to: Coordinates) {
  const earth = 6_371_000;
  const lat1 = (from.latitude * Math.PI) / 180;
  const lat2 = (to.latitude * Math.PI) / 180;
  const dLat = ((to.latitude - from.latitude) * Math.PI) / 180;
  const dLng = ((to.longitude - from.longitude) * Math.PI) / 180;
  const haversine =
    Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * earth * Math.asin(Math.min(1, Math.sqrt(haversine)));
}

/** Barangays whose center falls inside the circle, nearest first. */
export function selectBarangaysInCatchment(
  rows: readonly BarangayRecord[],
  center: Coordinates,
  radiusMeters: number,
  censusYear: number,
): BarangayCatchment {
  const latPad = radiusMeters / 111_320;
  const lngPad = radiusMeters / (111_320 * Math.max(0.01, Math.cos((center.latitude * Math.PI) / 180)));
  const barangays: BarangayHit[] = [];
  for (const row of rows) {
    if (Math.abs(row.latitude - center.latitude) > latPad) continue;
    if (Math.abs(row.longitude - center.longitude) > lngPad) continue;
    const distance = distanceMeters(center, row);
    if (distance <= radiusMeters) barangays.push({ ...row, distanceMeters: distance });
  }
  barangays.sort(
    (a, b) => a.distanceMeters - b.distanceMeters || a.name.localeCompare(b.name),
  );
  return {
    censusYear,
    count: barangays.length,
    population: barangays.reduce((sum, row) => sum + row.population, 0),
    barangays,
  };
}

export function formatBarangayCatchmentLine(summary: Pick<BarangayCatchment, "count" | "population" | "censusYear">) {
  const count = new Intl.NumberFormat("en").format(summary.count);
  const population = new Intl.NumberFormat("en").format(summary.population);
  const noun = summary.count === 1 ? "barangay center falls" : "barangay centers fall";
  return `${count} ${noun} inside the circle. Sum of their published ${summary.censusYear} populations: ${population}. This counts each whole barangay, not residents inside the circle.`;
}
