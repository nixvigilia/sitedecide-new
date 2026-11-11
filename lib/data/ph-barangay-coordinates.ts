import "server-only";

import { prisma } from "@/lib/prisma";
import type { BarangayRecord } from "@/lib/map/barangays";

const EMPTY_DB_MESSAGE =
  "Philippine barangay map data is missing in the database (no ph_barangays rows with coordinates). Run pnpm db:seed:ph then pnpm seed:ph:coordinates.";

export async function listPhBarangayMapRecords(): Promise<{ censusYear: number; rows: BarangayRecord[] }> {
  const rows = await prisma.phBarangay.findMany({
    where: {
      latitude: { not: null },
      longitude: { not: null },
    },
    select: {
      psgc: true,
      name: true,
      latitude: true,
      longitude: true,
      population2024: true,
      cityMunicipality: { select: { name: true } },
      province: { select: { name: true } },
    },
  });

  const censusYear = 2024;
  return {
    censusYear,
    rows: rows.map((row) => ({
      psgc: row.psgc,
      name: row.name,
      city: row.cityMunicipality.name,
      province: row.province?.name ?? "",
      latitude: row.latitude as number,
      longitude: row.longitude as number,
      population: row.population2024,
    })),
  };
}

/** Barangay centroids and population for map catchment and demographics. */
export async function loadPhBarangayMapIndex(): Promise<{ censusYear: number; rows: BarangayRecord[] }> {
  const fromDb = await listPhBarangayMapRecords();
  if (fromDb.rows.length === 0) throw new Error(EMPTY_DB_MESSAGE);
  return fromDb;
}
