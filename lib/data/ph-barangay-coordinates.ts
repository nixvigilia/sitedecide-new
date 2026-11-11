import "server-only";

import { readFileSync } from "node:fs";

import { PH_BARANGAYS_JSON_PATH } from "@/lib/ph/paths-app";
import { prisma } from "@/lib/prisma";
import type { BarangayRecord } from "@/lib/map/barangays";

type BarangayFile = {
  censusYear: number;
  rows: Array<[string, string, string, string, number, number, number]>;
};

export function loadPhBarangaysFromJson(): { censusYear: number; rows: BarangayRecord[] } {
  const raw = JSON.parse(readFileSync(PH_BARANGAYS_JSON_PATH, "utf8")) as BarangayFile;
  return {
    censusYear: raw.censusYear,
    rows: raw.rows.map(([psgc, name, city, province, latitude, longitude, population]) => ({
      psgc,
      name,
      city,
      province,
      latitude,
      longitude,
      population,
    })),
  };
}

function preferDatabase(): boolean {
  const source = process.env.PH_BARANGAY_SOURCE?.trim().toLowerCase();
  if (source === "json") return false;
  if (source === "db") return true;
  return true;
}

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

export async function loadPhBarangayMapIndex(): Promise<{ censusYear: number; rows: BarangayRecord[] }> {
  if (!preferDatabase()) return loadPhBarangaysFromJson();

  try {
    const fromDb = await listPhBarangayMapRecords();
    if (fromDb.rows.length > 0) return fromDb;
  } catch {
    // Fall back when the database is unavailable (e.g. local tests).
  }

  return loadPhBarangaysFromJson();
}
