import { config } from "dotenv";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { PrismaPg } from "@prisma/adapter-pg";

import { ensurePhDataLocal } from "../lib/ph/ensure-data";
import { loadPhGeographyFromApi } from "../lib/ph-geography/from-api";
import { PH_GEOGRAPHY_DATA_DIR } from "../lib/ph-geography/paths";
import { PH_GEOGRAPHY_RELEASE } from "../lib/ph-geography/release";
import { PrismaClient } from "../lib/generated/prisma/client";
import { seedPhLabor } from "./seed-ph-labor";

config({ path: [".env.local", ".env"], quiet: true });

const BATCH = 2_000;

function dataRootFromArgs(): string {
  const fromEnv = process.env.PH_GEOGRAPHY_DATA_ROOT?.trim();
  const dashIndex = process.argv.indexOf("--data-root");
  const fromArgv = dashIndex >= 0 ? process.argv[dashIndex + 1]?.trim() : undefined;
  const root = fromArgv || fromEnv || PH_GEOGRAPHY_DATA_DIR;
  return root;
}

async function createMany<T>(
  label: string,
  rows: T[],
  write: (batch: T[]) => Promise<{ count: number }>,
) {
  let written = 0;
  for (let index = 0; index < rows.length; index += BATCH) {
    const batch = rows.slice(index, index + BATCH);
    const result = await write(batch);
    written += result.count;
  }
  console.log(`${label}: ${written}`);
}

async function main() {
  const connectionString = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
  if (!connectionString) {
    console.error("DATABASE_URL is not set.");
    process.exit(1);
  }

  const dataRoot = dataRootFromArgs();
  const manifestPath = join(dataRoot, "manifest.json");
  if (!existsSync(manifestPath)) {
    if (dataRoot === PH_GEOGRAPHY_DATA_DIR) {
      await ensurePhDataLocal();
    } else {
      throw new Error(`Missing ${manifestPath}. Run pnpm ph:data:pull or pass a valid --data-root.`);
    }
  }

  console.log(`Loading ${dataRoot}…`);
  const data = loadPhGeographyFromApi(dataRoot);
  console.log(
    `Parsed ${data.regions.length} regions, ${data.provinces.length} provinces, ${data.cityMunicipalities.length} cities/municipalities, ${data.submunicipalities.length} submunicipalities, ${data.barangays.length} barangays.`,
  );

  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
  try {
    await prisma.$transaction(
      async (tx) => {
        await tx.phBarangay.deleteMany();
        await tx.phSubmunicipality.deleteMany();
        await tx.phCityMunicipality.deleteMany();
        await tx.phProvince.deleteMany();
        await tx.phRegion.deleteMany();
        await tx.phGeographyRelease.deleteMany();

        await tx.phGeographyRelease.upsert({
          where: { id: PH_GEOGRAPHY_RELEASE.id },
          create: PH_GEOGRAPHY_RELEASE,
          update: {
            asOf: PH_GEOGRAPHY_RELEASE.asOf,
            sourceUrl: PH_GEOGRAPHY_RELEASE.sourceUrl,
            publisher: PH_GEOGRAPHY_RELEASE.publisher,
          },
        });

        const releaseId = PH_GEOGRAPHY_RELEASE.id;
        const stamp = <T extends object>(rows: T[]) => rows.map((row) => ({ ...row, releaseId }));

        await createMany("regions", stamp(data.regions), (batch) => tx.phRegion.createMany({ data: batch }));
        await createMany("provinces", stamp(data.provinces), (batch) => tx.phProvince.createMany({ data: batch }));
        await createMany("cities/municipalities", stamp(data.cityMunicipalities), (batch) =>
          tx.phCityMunicipality.createMany({ data: batch }),
        );
        await createMany("submunicipalities", stamp(data.submunicipalities), (batch) =>
          tx.phSubmunicipality.createMany({ data: batch }),
        );
        await createMany("barangays", stamp(data.barangays), (batch) => tx.phBarangay.createMany({ data: batch }));
      },
      { timeout: 180_000, maxWait: 30_000 },
    );
    try {
      await seedPhLabor(prisma);
    } catch (error) {
      console.warn(error instanceof Error ? error.message : error);
      console.warn("Labor statistics were not reseeded. Run pnpm db:seed:labor after the labor migration is applied.");
    }
  } finally {
    await prisma.$disconnect();
  }
}

void main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
