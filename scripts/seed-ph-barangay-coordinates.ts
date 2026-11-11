/**
 * Copies barangay centroids from data/ph/ph-barangays.json into ph_barangays.
 *
 * Build the JSON first (fish-and-bear/psgc → scripts/build-ph-barangays.mjs).
 *
 *   pnpm seed:ph:coordinates
 */
import { config } from "dotenv";
import { readFileSync } from "node:fs";
import { Pool } from "pg";

import { PH_BARANGAYS_JSON_PATH } from "../lib/ph/paths";

config({ path: [".env.local", ".env"], quiet: true });

type BarangayFile = {
  rows: Array<[string, string, string, string, number, number, number]>;
};

const BATCH = 2_000;
const COORD_SOURCE = "hdx_via_ph_barangays_json";

const BULK_UPDATE = `
  UPDATE ph_barangays AS b
  SET
    latitude = v.latitude,
    longitude = v.longitude,
    coordinate_source = $4
  FROM (
    SELECT
      unnest($1::text[]) AS psgc,
      unnest($2::double precision[]) AS latitude,
      unnest($3::double precision[]) AS longitude
  ) AS v
  WHERE b.psgc = v.psgc
`;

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

  const pool = new Pool({ connectionString });
  let updated = 0;

  try {
    await pool.query(
      `UPDATE ph_barangays SET latitude = NULL, longitude = NULL, coordinate_source = NULL`,
    );

    for (let index = 0; index < file.rows.length; index += BATCH) {
      const batch = file.rows.slice(index, index + BATCH);
      const psgcs = batch.map(([psgc]) => psgc);
      const latitudes = batch.map(([, , , , latitude]) => latitude);
      const longitudes = batch.map(([, , , , , longitude]) => longitude);

      const result = await pool.query(BULK_UPDATE, [psgcs, latitudes, longitudes, COORD_SOURCE]);
      updated += result.rowCount ?? 0;

      const done = Math.min(index + BATCH, file.rows.length);
      console.log(`  ${done}/${file.rows.length} (${updated} rows updated)`);
    }

    const counts = await pool.query<{ with_coords: string; total: string }>(
      `SELECT
         COUNT(*) FILTER (WHERE latitude IS NOT NULL)::text AS with_coords,
         COUNT(*)::text AS total
       FROM ph_barangays`,
    );
    const withCoords = Number(counts.rows[0]?.with_coords ?? 0);
    const total = Number(counts.rows[0]?.total ?? 0);
    console.log(JSON.stringify({ fileRows: file.rows.length, updated, withCoords, totalBarangays: total }, null, 2));
  } finally {
    await pool.end();
  }
}

void main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
