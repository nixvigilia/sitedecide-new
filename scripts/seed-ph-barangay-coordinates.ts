/**
 * Copies barangay centroids from data/ph/ph-barangays.json into ph_barangays.
 *
 * Build the JSON first (fish-and-bear/psgc → scripts/build-ph-barangays.mjs).
 *
 *   pnpm seed:ph:coordinates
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

const BATCH = 500;

async function main() {
  const connectionString = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
  if (!connectionString) {
    console.error("DATABASE_URL is not set.");
    process.exit(1);
  }

  const file = JSON.parse(readFileSync(PH_BARANGAYS_JSON_PATH, "utf8")) as BarangayFile;
  if (!file.rows.length) {
    console.error("data/ph/ph-barangays.json has no rows.");
    process.exit(1);
  }

  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
  let updated = 0;

  try {
    await prisma.phBarangay.updateMany({
      data: { latitude: null, longitude: null, coordinateSource: null },
    });

    for (let index = 0; index < file.rows.length; index += BATCH) {
      const batch = file.rows.slice(index, index + BATCH);
      const results = await prisma.$transaction(
        batch.map(([psgc, , , , latitude, longitude]) =>
          prisma.phBarangay.updateMany({
            where: { psgc },
            data: {
              latitude,
              longitude,
              coordinateSource: "hdx_via_ph_barangays_json",
            },
          }),
        ),
      );
      updated += results.reduce((sum, row) => sum + row.count, 0);
      console.log(
        `  ${Math.min(index + BATCH, file.rows.length)}/${file.rows.length} (${updated} rows updated)`,
      );
    }

    const withCoords = await prisma.phBarangay.count({ where: { latitude: { not: null } } });
    const total = await prisma.phBarangay.count();
    console.log(JSON.stringify({ fileRows: file.rows.length, updated, withCoords, totalBarangays: total }, null, 2));
  } finally {
    await prisma.$disconnect();
  }
}

void main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
