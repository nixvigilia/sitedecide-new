/**
 * Reports barangays missing centroids in the DB vs data/ph/ph-barangays.json.
 *
 *   pnpm exec tsx scripts/check-ph-barangay-coordinates.ts
 */
import { config } from "dotenv";
import { readFileSync } from "node:fs";
import { PrismaPg } from "@prisma/adapter-pg";

import { PrismaClient } from "../lib/generated/prisma/client";
import { PH_BARANGAYS_JSON_PATH } from "../lib/ph/paths";

config({ path: [".env.local", ".env"], quiet: true });

type BarangayFile = {
  rows: Array<[string, string, string, string, number, number, number]>;
};

async function main() {
  const connectionString = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
  if (!connectionString) {
    console.error("DATABASE_URL is not set.");
    process.exit(1);
  }

  const file = JSON.parse(readFileSync(PH_BARANGAYS_JSON_PATH, "utf8")) as BarangayFile;
  const jsonByPsgc = new Map(file.rows.map((row) => [row[0], row]));

  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
  try {
    const total = await prisma.phBarangay.count();
    const withCoords = await prisma.phBarangay.count({
      where: { latitude: { not: null }, longitude: { not: null } },
    });
    const missingInDb = await prisma.phBarangay.findMany({
      where: { OR: [{ latitude: null }, { longitude: null }] },
      select: {
        psgc: true,
        name: true,
        cityMunicipality: { select: { name: true } },
        province: { select: { name: true } },
      },
      orderBy: { psgc: "asc" },
    });

    const dbRows = await prisma.phBarangay.findMany({ select: { psgc: true } });
    const dbPsgc = new Set(dbRows.map((row) => row.psgc));

    const inDbNotJson: string[] = [];
    for (const psgc of dbPsgc) {
      if (!jsonByPsgc.has(psgc)) inDbNotJson.push(psgc);
    }
    inDbNotJson.sort();

    const inJsonNotDb: string[] = [];
    for (const psgc of jsonByPsgc.keys()) {
      if (!dbPsgc.has(psgc)) inJsonNotDb.push(psgc);
    }
    inJsonNotDb.sort();

    const missingHasJsonCoord = missingInDb.filter((row) => jsonByPsgc.has(row.psgc));
    const missingNoJsonCoord = missingInDb.filter((row) => !jsonByPsgc.has(row.psgc));

    console.log(
      JSON.stringify(
        {
          database: {
            totalBarangays: total,
            withCoordinates: withCoords,
            missingCoordinates: missingInDb.length,
          },
          phBarangaysJson: {
            rows: file.rows.length,
          },
          codeSetDiff: {
            inDatabaseNotInJson: inDbNotJson.length,
            inJsonNotInDatabase: inJsonNotDb.length,
          },
          missingBreakdown: {
            inDbButNoCoord_yetHasJsonRow: missingHasJsonCoord.length,
            inDbButNoCoord_andNotInJson: missingNoJsonCoord.length,
          },
          samples: {
            missingInDb: missingInDb.slice(0, 15).map((row) => ({
              psgc: row.psgc,
              name: row.name,
              city: row.cityMunicipality.name,
              province: row.province?.name ?? null,
              inJson: jsonByPsgc.has(row.psgc),
            })),
            inDbNotJson: inDbNotJson.slice(0, 15),
            inJsonNotDb: inJsonNotDb.slice(0, 15),
          },
        },
        null,
        2,
      ),
    );
  } finally {
    await prisma.$disconnect();
  }
}

void main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
