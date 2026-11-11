import { config } from "dotenv";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { PrismaPg } from "@prisma/adapter-pg";

import type { PrismaClient } from "../lib/generated/prisma/client";
import { PrismaClient as PrismaClientCtor } from "../lib/generated/prisma/client";
import {
  industryKeyFromLabel,
  normalizePhPlaceName,
  psgcRegionName,
  selectFiesVariant,
  type ParsedFiesArea,
} from "../lib/ph-labor/parse";
import { PH_PSA_DATA_DIR } from "../lib/ph/paths";
import { PH_FIES_RELEASE, PH_OWS_RELEASE } from "../lib/ph-labor/release";

config({ path: [".env.local", ".env"], quiet: true });

const DATA_ROOT = PH_PSA_DATA_DIR;

type PlaceName = { psgc: string; name: string; regionPsgc: string };

function parseCsv(text: string) {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const source = text.replace(/^\uFEFF/, "");
  for (let index = 0; index < source.length; index += 1) {
    const char = source[index];
    if (quoted) {
      if (char === '"') {
        if (source[index + 1] === '"') {
          cell += '"';
          index += 1;
        } else quoted = false;
      } else cell += char;
      continue;
    }
    if (char === '"') quoted = true;
    else if (char === ",") {
      row.push(cell);
      cell = "";
    } else if (char === "\n") {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else if (char !== "\r") cell += char;
  }
  if (cell.length || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((record) => record.some((value) => value.trim()));
}

function parsePeso(value: string) {
  const parsed = Number(value.replace(/,/g, "").trim());
  if (!Number.isInteger(parsed)) throw new Error(`Expected a whole peso amount, got ${value}`);
  return parsed;
}

function matchPlace(rows: PlaceName[], matchName: string, regionPsgc: string | null) {
  const named = rows.filter((row) => normalizePhPlaceName(row.name) === matchName);
  const inRegion = regionPsgc ? named.filter((row) => row.regionPsgc === regionPsgc) : named;
  if (inRegion.length === 1) return inRegion[0];
  if (named.length === 1) return named[0];
  return null;
}

async function loadFiesAreas(): Promise<ParsedFiesArea[]> {
  const file = JSON.parse(await readFile(join(DATA_ROOT, "fies", "family-income.json"), "utf8")) as {
    areas?: ParsedFiesArea[];
  };
  if (file.areas?.length) return file.areas;
  throw new Error("data/ph/psa/fies/family-income.json has no areas. Run scripts/build-ph-labor-fies.mjs.");
}

export async function seedPhLabor(prisma: PrismaClient) {
  const [regions, provinces, cities] = await Promise.all([
    prisma.phRegion.findMany({ select: { psgc: true, name: true, regionName: true } }),
    prisma.phProvince.findMany({ select: { psgc: true, name: true, regionPsgc: true } }),
    prisma.phCityMunicipality.findMany({ select: { psgc: true, name: true, regionPsgc: true } }),
  ]);
  if (!regions.length) throw new Error("PSGC regions are empty. Run pnpm db:seed:ph first.");

  const regionByOfficialName = new Map(regions.map((region) => [region.regionName.toLowerCase(), region]));
  const warnings: string[] = [];

  function regionForLabel(label: string) {
    const official = psgcRegionName(label);
    if (!official) return null;
    return regionByOfficialName.get(official.toLowerCase()) ?? null;
  }

  const areas = await loadFiesAreas();
  const incomeRows: {
    releaseId: string;
    psgc: string;
    level: "region" | "province" | "city";
    name: string;
    year: number;
    preliminary: boolean;
    families: number;
    averageIncomePhp: number;
    averageExpenditurePhp: number;
  }[] = [];

  const grouped = new Map<string, ParsedFiesArea[]>();
  for (const area of areas) {
    const key = `${area.level}|${area.matchName}|${area.regionLabel ?? ""}`;
    grouped.set(key, [...(grouped.get(key) ?? []), area]);
  }

  for (const group of grouped.values()) {
    const sample = group[0];
    const parent = sample.regionLabel ? regionForLabel(sample.regionLabel) : regionForLabel(sample.label);
    let psgc: string | null = null;
    let name = sample.label;
    if (sample.level === "region") {
      const region = regionForLabel(sample.label);
      psgc = region?.psgc ?? null;
      name = region?.regionName ?? sample.matchName;
    } else if (sample.level === "province") {
      const province = matchPlace(provinces, sample.matchName, parent?.psgc ?? null);
      psgc = province?.psgc ?? null;
      name = province?.name ?? sample.label;
    } else {
      const city = matchPlace(cities, sample.matchName, parent?.psgc ?? null);
      psgc = city?.psgc ?? null;
      name = city?.name ?? sample.label;
    }
    if (!psgc) {
      warnings.push(`FIES ${sample.level} not matched: ${sample.label}`);
      continue;
    }
    for (const year of [2021, 2023, 2025] as const) {
      const chosen = selectFiesVariant(year, group);
      const figures = chosen?.years[year];
      if (!figures) continue;
      incomeRows.push({
        releaseId: PH_FIES_RELEASE.id,
        psgc,
        level: sample.level,
        name,
        year,
        preliminary: year === PH_FIES_RELEASE.preliminaryYear,
        families: figures.families,
        averageIncomePhp: figures.averageIncomePhp,
        averageExpenditurePhp: figures.averageExpenditurePhp,
      });
    }
  }

  const regionalCsv = parseCsv(await readFile(join(DATA_ROOT, "ows", "regional-wages-2024-08.csv"), "utf8"));
  const regionalWages: {
    releaseId: string;
    regionPsgc: string;
    basicPay: number;
    allowance: number;
    wageRate: number;
  }[] = [];
  for (const record of regionalCsv.slice(2)) {
    const label = record[0]?.trim();
    if (!label || /^philippines$/i.test(label)) continue;
    const region = regionForLabel(label);
    if (!region) {
      warnings.push(`OWS region not matched: ${label}`);
      continue;
    }
    regionalWages.push({
      releaseId: PH_OWS_RELEASE.id,
      regionPsgc: region.psgc,
      basicPay: parsePeso(record[1] ?? ""),
      allowance: parsePeso(record[2] ?? ""),
      wageRate: parsePeso(record[3] ?? ""),
    });
  }

  const industryCsv = parseCsv(await readFile(join(DATA_ROOT, "ows", "industry-wages-2024-08.csv"), "utf8"));
  const industryWages = industryCsv.slice(2).flatMap((record) => {
    const label = record[0]?.replace(/^\.+/, "").trim();
    if (!label) return [];
    return [
      {
        releaseId: PH_OWS_RELEASE.id,
        industryKey: industryKeyFromLabel(label),
        label,
        basicPay: parsePeso(record[1] ?? ""),
        allowance: parsePeso(record[2] ?? ""),
        wageRate: parsePeso(record[3] ?? ""),
      },
    ];
  });

  await prisma.phFamilyIncome.deleteMany({ where: { releaseId: PH_FIES_RELEASE.id } });
  await prisma.phRegionalWage.deleteMany({ where: { releaseId: PH_OWS_RELEASE.id } });
  await prisma.phIndustryWage.deleteMany({ where: { releaseId: PH_OWS_RELEASE.id } });
  await prisma.phFamilyIncomeRelease.upsert({
    where: { id: PH_FIES_RELEASE.id },
    create: PH_FIES_RELEASE,
    update: {
      publisher: PH_FIES_RELEASE.publisher,
      sourceUrl: PH_FIES_RELEASE.sourceUrl,
      title: PH_FIES_RELEASE.title,
      preliminaryYear: PH_FIES_RELEASE.preliminaryYear,
    },
  });
  await prisma.phLaborStatisticsRelease.upsert({
    where: { id: PH_OWS_RELEASE.id },
    create: PH_OWS_RELEASE,
    update: {
      asOf: PH_OWS_RELEASE.asOf,
      publisher: PH_OWS_RELEASE.publisher,
      sourceUrl: PH_OWS_RELEASE.sourceUrl,
      title: PH_OWS_RELEASE.title,
    },
  });
  await prisma.phFamilyIncome.createMany({ data: incomeRows });
  await prisma.phRegionalWage.createMany({ data: regionalWages });
  await prisma.phIndustryWage.createMany({ data: industryWages });

  console.log(
    `FIES rows: ${incomeRows.length}. Regional wages: ${regionalWages.length}. Industry wages: ${industryWages.length}.`,
  );
  for (const warning of warnings) console.warn(warning);
  if (warnings.length) console.warn(`${warnings.length} labor rows were skipped.`);
}

async function main() {
  const connectionString = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
  if (!connectionString) {
    console.error("DATABASE_URL is not set.");
    process.exit(1);
  }
  const prisma = new PrismaClientCtor({ adapter: new PrismaPg({ connectionString }) });
  try {
    await seedPhLabor(prisma);
  } finally {
    await prisma.$disconnect();
  }
}

const entry = process.argv[1]?.replaceAll("\\", "/") ?? "";
if (entry.endsWith("seed-ph-labor.ts")) {
  void main().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
}
