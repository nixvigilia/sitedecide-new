/**
 * Downloads PSA PSGC via classification.psa.gov.ph and writes JSON files matching data/api layout.
 *
 *   pnpm fetch:psgc
 *   pnpm fetch:psgc -- --version Q3_2026 --out data/ph/psgc/Q3_2026
 */
import { config } from "dotenv";
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { loadPhGeographyFromApi } from "@/lib/ph-geography/from-api";
import { PH_DATA_DIR, PH_GEOGRAPHY_DATA_DIR } from "@/lib/ph/paths";
import {
  apiCityClass,
  apiIncomeClassification,
  apiUrbanRural,
  cityMunicipalityPsgcFrom,
  fetchPsaPsgcPages,
  normalizePsgc10,
  parseLegacyCode,
  populationForYear,
  provincePsgcFrom,
  regionPsgcFrom,
  type PsaPsgcRow,
} from "@/lib/ph-geography/psa-classification";

config({ path: [".env.local", ".env"], quiet: true });

type JsonRecord = Record<string, unknown>;

type RegionMeta = {
  name: string;
  regionName: string;
  population2020?: number;
  population2024?: number;
};

function parseArgs(argv: string[]) {
  let version = "Q3_2026";
  let out = join(PH_DATA_DIR, "psgc", version);
  let preserveFrom = PH_GEOGRAPHY_DATA_DIR;

  for (let index = 0; index < argv.length; index++) {
    const arg = argv[index];
    if (arg === "--version") version = argv[++index] ?? version;
    else if (arg === "--out") out = argv[++index] ?? out;
    else if (arg === "--preserve-from") preserveFrom = argv[++index] ?? preserveFrom;
    else if (arg === "--help" || arg === "-h") {
      console.log(
        `Usage: tsx scripts/fetch-psa-psgc.ts [--version Q3_2026] [--out data/ph/psgc/Q3_2026] [--preserve-from data/ph/psgc/Q3_2026]`,
      );
      process.exit(0);
    }
  }

  if (!out.includes(version.replace(/\//g, "-"))) {
    out = join(out);
  }
  return { version, out, preserveFrom };
}

function writeJson(path: string, value: unknown) {
  writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`, "utf8");
}

function loadRegionMetaMap(root: string): Map<string, RegionMeta> {
  const path = join(root, "regions.json");
  const rows = JSON.parse(readFileSync(path, "utf8")) as JsonRecord[];
  const map = new Map<string, RegionMeta>();
  for (const row of rows) {
    const psgc = row.psgc10DigitCode;
    if (typeof psgc !== "string") continue;
    map.set(psgc, {
      name: String(row.name ?? ""),
      regionName: String(row.regionName ?? row.name ?? ""),
      population2020:
        typeof row.population2020 === "number" && Number.isFinite(row.population2020)
          ? row.population2020
          : undefined,
      population2024:
        typeof row.population2024 === "number" && Number.isFinite(row.population2024)
          ? row.population2024
          : undefined,
    });
  }
  return map;
}

type PreservedRow = {
  population2020?: number;
  population2024?: number;
  isCapital?: boolean;
};

function preservedPopulation(value: unknown): number | undefined {
  if (value === "-" || value == null || value === "") return undefined;
  if (typeof value === "number" && Number.isFinite(value)) return Math.round(value);
  return undefined;
}

function loadPreservedRows(root: string): Map<string, PreservedRow> {
  const map = new Map<string, PreservedRow>();
  const dirs = ["provinces", "cities", "municipalities", "submunicipalities", "barangays"] as const;
  for (const dir of dirs) {
    const folder = join(root, dir);
    let files: string[] = [];
    try {
      files = readdirSync(folder).filter((file) => file.endsWith(".json"));
    } catch {
      continue;
    }
    for (const file of files) {
      const rows = JSON.parse(readFileSync(join(folder, file), "utf8")) as JsonRecord[];
      const row = rows[0];
      if (!row || typeof row.psgc10DigitCode !== "string") continue;
      map.set(row.psgc10DigitCode, {
        population2020: preservedPopulation(row.population2020),
        population2024: preservedPopulation(row.population2024),
        isCapital: typeof row.isCapital === "boolean" ? row.isCapital : undefined,
      });
    }
  }
  return map;
}

function mergePopulation(
  row: PsaPsgcRow,
  year: 2020 | 2024,
  psgc10: string,
  preserved: Map<string, PreservedRow>,
): number {
  const fromApi = populationForYear(row, year);
  if (fromApi != null) return fromApi;
  const fromDisk = preserved.get(psgc10);
  const value = year === 2020 ? fromDisk?.population2020 : fromDisk?.population2024;
  if (value != null) return value;
  throw new Error(`${psgc10} is missing population for ${year}`);
}

function regionLabels(areaName: string, meta: RegionMeta | undefined): RegionMeta {
  if (meta) return meta;
  const match = areaName.match(/^(.+?)\s*\((.+)\)\s*$/);
  if (match) {
    return { regionName: match[1].trim(), name: match[2].trim() };
  }
  return { name: areaName.trim(), regionName: areaName.trim() };
}

function regionRowScore(row: PsaPsgcRow): number {
  const p2020 = populationForYear(row, 2020) != null ? 1 : 0;
  const p2024 = populationForYear(row, 2024) != null ? 1 : 0;
  const code = normalizePsgc10(row.code, row);
  const codeOk = /^\d{10}$/.test(code) && code.endsWith("00000000") ? 1 : 0;
  return p2020 + p2024 + codeOk;
}

function dedupeRegions(rows: PsaPsgcRow[]): PsaPsgcRow[] {
  const byReg = new Map<number, PsaPsgcRow>();
  for (const row of rows) {
    if (row.geographic_level !== "Reg" || row.reg <= 0) continue;
    const existing = byReg.get(row.reg);
    if (!existing || regionRowScore(row) > regionRowScore(existing)) byReg.set(row.reg, row);
  }
  return [...byReg.values()].sort((a, b) => a.reg - b.reg);
}

function writeSingleRecord(root: string, folder: string, record: JsonRecord) {
  const psgc = record.psgc10DigitCode;
  if (typeof psgc !== "string") throw new Error("record is missing psgc10DigitCode");
  const dir = join(root, folder);
  mkdirSync(dir, { recursive: true });
  writeJson(join(dir, `${psgc}.json`), [record]);
}

async function main() {
  const token = process.env.PSA_CLASSIFICATION_API_KEY?.trim();
  if (!token) {
    console.error("PSA_CLASSIFICATION_API_KEY is not set.");
    process.exit(1);
  }

  const { version, out, preserveFrom } = parseArgs(process.argv.slice(2));
  const regionMeta = loadRegionMetaMap(preserveFrom);
  const preservedRows = loadPreservedRows(preserveFrom);

  console.log(`Fetching PSA PSGC ${version} → ${out}`);
  const [regionRows, provinceRows, municipalityRows, barangayRows] = await Promise.all([
    fetchPsaPsgcPages(version, "regions", token),
    fetchPsaPsgcPages(version, "provinces", token),
    fetchPsaPsgcPages(version, "municipalities", token),
    fetchPsaPsgcPages(version, "barangays", token),
  ]);

  const regionsFromApi = dedupeRegions(regionRows);
  const provincePsgc = new Set<string>();

  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  for (const sub of ["provinces", "cities", "municipalities", "submunicipalities", "barangays"]) {
    mkdirSync(join(out, sub), { recursive: true });
  }

  const regions: JsonRecord[] = regionsFromApi.map((row) => {
    const psgc10 = normalizePsgc10(row.code, row);
    const preserved = regionMeta.get(psgc10);
    const labels = regionLabels(row.area_name, preserved);
    const population2020 = populationForYear(row, 2020) ?? preserved?.population2020;
    const population2024 = populationForYear(row, 2024) ?? preserved?.population2024;
    if (population2020 == null) throw new Error(`region ${psgc10} is missing population for 2020`);
    if (population2024 == null) throw new Error(`region ${psgc10} is missing population for 2024`);
    return {
      psgc10DigitCode: psgc10,
      name: labels.name,
      code: parseLegacyCode(row.correspondence_code) ?? "Unavailable",
      geographicLevel: "Reg",
      incomeClassification: apiIncomeClassification(row.income_classification),
      population2020,
      population2024,
      regionName: labels.regionName,
    };
  });
  writeJson(join(out, "regions.json"), regions);

  let provinceCount = 0;
  let hucCityCount = 0;
  for (const row of provinceRows) {
    const psgc10 = normalizePsgc10(row.code, row);
    if (row.geographic_level === "Prov") {
      provincePsgc.add(psgc10);
      provinceCount += 1;
      writeSingleRecord(out, "provinces", {
        psgc10DigitCode: psgc10,
        name: row.area_name.trim(),
        code: parseLegacyCode(row.correspondence_code) ?? "Unavailable",
        geographicLevel: "Prov",
        incomeClassification: apiIncomeClassification(row.income_classification),
        population2020: mergePopulation(row, 2020, psgc10, preservedRows),
        population2024: mergePopulation(row, 2024, psgc10, preservedRows),
        regionCode: regionPsgcFrom(psgc10),
        ...(row.old_name.trim() ? { oldName: row.old_name.trim() } : {}),
      });
      continue;
    }

    if (row.geographic_level === "City") {
      hucCityCount += 1;
      const cityClass = apiCityClass(row.city_class);
      if (!cityClass) throw new Error(`HUC ${psgc10} is missing cityClass`);
      writeSingleRecord(out, "cities", {
        psgc10DigitCode: psgc10,
        name: row.area_name.trim(),
        code: parseLegacyCode(row.correspondence_code) ?? "Unavailable",
        geographicLevel: "City",
        cityClass,
        incomeClassification: apiIncomeClassification(row.income_classification),
        population2020: mergePopulation(row, 2020, psgc10, preservedRows),
        population2024: mergePopulation(row, 2024, psgc10, preservedRows),
        regionCode: regionPsgcFrom(psgc10),
        provinceCode: psgc10,
        isCapital: preservedRows.get(psgc10)?.isCapital ?? false,
        ...(row.old_name.trim() ? { oldName: row.old_name.trim() } : {}),
      });
    }
  }

  let componentCityCount = 0;
  let municipalityCount = 0;
  let submunicipalityCount = 0;
  for (const row of municipalityRows) {
    const psgc10 = normalizePsgc10(row.code, row);
    const regionCode = regionPsgcFrom(psgc10);
    const provinceCode = provincePsgcFrom(psgc10);

    if (row.geographic_level === "City") {
      componentCityCount += 1;
      const cityClass = apiCityClass(row.city_class);
      if (!cityClass) throw new Error(`city ${psgc10} is missing cityClass`);
      writeSingleRecord(out, "cities", {
        psgc10DigitCode: psgc10,
        name: row.area_name.trim(),
        code: parseLegacyCode(row.correspondence_code) ?? "Unavailable",
        geographicLevel: "City",
        cityClass,
        incomeClassification: apiIncomeClassification(row.income_classification),
        population2020: mergePopulation(row, 2020, psgc10, preservedRows),
        population2024: mergePopulation(row, 2024, psgc10, preservedRows),
        regionCode,
        provinceCode,
        isCapital: preservedRows.get(psgc10)?.isCapital ?? false,
        ...(row.old_name.trim() ? { oldName: row.old_name.trim() } : {}),
      });
      continue;
    }

    if (row.geographic_level === "Mun") {
      municipalityCount += 1;
      writeSingleRecord(out, "municipalities", {
        psgc10DigitCode: psgc10,
        name: row.area_name.trim(),
        code: parseLegacyCode(row.correspondence_code) ?? "Unavailable",
        geographicLevel: "Mun",
        incomeClassification: apiIncomeClassification(row.income_classification),
        population2020: mergePopulation(row, 2020, psgc10, preservedRows),
        population2024: mergePopulation(row, 2024, psgc10, preservedRows),
        regionCode,
        provinceCode,
        isCapital: preservedRows.get(psgc10)?.isCapital ?? false,
        ...(row.old_name.trim() ? { oldName: row.old_name.trim() } : {}),
      });
      continue;
    }

    if (row.geographic_level === "SubMun") {
      submunicipalityCount += 1;
      writeSingleRecord(out, "submunicipalities", {
        psgc10DigitCode: psgc10,
        name: row.area_name.trim(),
        code: parseLegacyCode(row.correspondence_code) ?? "Unavailable",
        geographicLevel: "SubMun",
        incomeClassification: apiIncomeClassification(row.income_classification),
        population2020: mergePopulation(row, 2020, psgc10, preservedRows),
        population2024: mergePopulation(row, 2024, psgc10, preservedRows),
        regionCode,
        provinceCode: false,
        cityMunicipalityCode: `${psgc10.slice(0, 5)}00000`,
      });
    }
  }

  let barangayCount = 0;
  for (const row of barangayRows) {
    const psgc10 = normalizePsgc10(row.code, row);
    const urbanRural = apiUrbanRural(row.urban_rural);
    if (!urbanRural) throw new Error(`barangay ${psgc10} is missing urbanRural`);
    const population2020 = populationForYear(row, 2020) ?? preservedRows.get(psgc10)?.population2020;
    const isPoblacion = row.status.toLowerCase().includes("pob") || /\(pob\.?\)/i.test(row.area_name);
    barangayCount += 1;
    if (barangayCount % 2_000 === 0) {
      console.log(`  barangays: ${barangayCount}/${barangayRows.length}`);
    }

    writeSingleRecord(out, "barangays", {
      psgc10DigitCode: psgc10,
      name: row.area_name.trim(),
      code: parseLegacyCode(row.correspondence_code) ?? "Unavailable",
      geographicLevel: "Brgy",
      urbanRural,
      population2020: population2020 ?? "-",
      population2024: mergePopulation(row, 2024, psgc10, preservedRows),
      regionCode: regionPsgcFrom(psgc10),
      provinceCode: provincePsgcFrom(psgc10),
      cityMunicipalityCode: cityMunicipalityPsgcFrom(psgc10, regionPsgcFrom(psgc10)),
      isPoblacion,
    });
  }

  const manifest = {
    version,
    fetchedAt: new Date().toISOString(),
    source: `https://classification.psa.gov.ph/psgc/${version}/`,
    counts: {
      regions: regions.length,
      provinces: provinceCount,
      hucCities: hucCityCount,
      componentCities: componentCityCount,
      municipalities: municipalityCount,
      submunicipalities: submunicipalityCount,
      barangays: barangayCount,
    },
    preserveFrom,
  };
  writeJson(join(out, "manifest.json"), manifest);

  console.log("Normalizing barangay parent PSGC codes…");
  for (const file of readdirSync(join(out, "barangays"))) {
    if (!file.endsWith(".json")) continue;
    const path = join(out, "barangays", file);
    const rows = JSON.parse(readFileSync(path, "utf8")) as JsonRecord[];
    const row = rows[0];
    const psgc = String(row.psgc10DigitCode);
    const regionCode = regionPsgcFrom(psgc);
    row.regionCode = regionCode;
    row.provinceCode = `${psgc.slice(0, 5)}00000`;
    row.cityMunicipalityCode = cityMunicipalityPsgcFrom(psgc, regionCode);
    writeFileSync(path, `${JSON.stringify([row], null, 2)}\n`, "utf8");
  }

  console.log("Validating with loadPhGeographyFromApi…");
  const parsed = loadPhGeographyFromApi(out);
  console.log(
    `Parsed ${parsed.regions.length} regions, ${parsed.provinces.length} provinces, ${parsed.cityMunicipalities.length} cities/municipalities, ${parsed.submunicipalities.length} submunicipalities, ${parsed.barangays.length} barangays.`,
  );
  console.log(JSON.stringify(manifest, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
