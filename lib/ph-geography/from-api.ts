import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { PH_GEOGRAPHY_DATA_DIR } from "@/lib/ph-geography/paths";
import {
  parseCensusCount,
  parseCityClass,
  parseIncomeClassification,
  parseLegacyCode,
  parseOptionalName,
  parsePsgc,
  parseRequiredCensusCount,
  parseUrbanRural,
  resolveProvincePsgc,
  submunicipalityPsgcForBarangay,
  type PhBarangayRecord,
  type PhCityMunicipalityRecord,
  type PhProvinceRecord,
  type PhRegionRecord,
  type PhSubmunicipalityRecord,
} from "@/lib/ph-geography/parse";

type JsonRecord = Record<string, unknown>;

export type PhGeographySeed = {
  regions: PhRegionRecord[];
  provinces: PhProvinceRecord[];
  cityMunicipalities: PhCityMunicipalityRecord[];
  submunicipalities: PhSubmunicipalityRecord[];
  barangays: PhBarangayRecord[];
};

function readJsonFile(path: string): unknown {
  return JSON.parse(readFileSync(path, "utf8"));
}

function recordsIn(value: unknown, path: string): JsonRecord[] {
  const rows = Array.isArray(value) ? value : [value];
  if (!rows.length) throw new Error(`${path} has no records`);
  return rows.map((row, index) => {
    if (!row || typeof row !== "object" || Array.isArray(row)) {
      throw new Error(`${path}[${index}] is not an object`);
    }
    return row as JsonRecord;
  });
}

function loadDir(root: string, dir: string): JsonRecord[] {
  const folder = join(root, dir);
  return readdirSync(folder)
    .filter((file) => file.endsWith(".json"))
    .sort()
    .flatMap((file) => recordsIn(readJsonFile(join(folder, file)), join(dir, file)));
}

function requiredString(row: JsonRecord, key: string, label: string): string {
  const value = row[key];
  if (typeof value !== "string" || !value.trim()) throw new Error(`${label} is missing ${key}`);
  return value.trim();
}

function requiredBoolean(row: JsonRecord, key: string, label: string): boolean {
  const value = row[key];
  if (typeof value !== "boolean") throw new Error(`${label} is missing ${key}`);
  return value;
}

export function loadPhGeographyFromApi(root = PH_GEOGRAPHY_DATA_DIR): PhGeographySeed {
  const regions = recordsIn(readJsonFile(join(root, "regions.json")), "regions.json").map((row) => {
    const psgc = parsePsgc(row.psgc10DigitCode, "region");
    return {
      psgc,
      name: requiredString(row, "name", `region ${psgc}`),
      regionName: requiredString(row, "regionName", `region ${psgc}`),
      legacyCode: parseLegacyCode(row.code),
      population2020: parseRequiredCensusCount(row.population2020),
      population2024: parseRequiredCensusCount(row.population2024),
    };
  });

  const provinces = loadDir(root, "provinces").map((row) => {
    const psgc = parsePsgc(row.psgc10DigitCode, "province");
    const incomeClassification = parseIncomeClassification(row.incomeClassification);
    if (!incomeClassification) throw new Error(`province ${psgc} is missing incomeClassification`);
    return {
      psgc,
      regionPsgc: parsePsgc(row.regionCode, `province ${psgc} region`),
      name: requiredString(row, "name", `province ${psgc}`),
      oldName: parseOptionalName(row.oldName),
      legacyCode: parseLegacyCode(row.code),
      incomeClassification,
      population2020: parseRequiredCensusCount(row.population2020),
      population2024: parseRequiredCensusCount(row.population2024),
    };
  });

  const knownProvinces = new Set(provinces.map((row) => row.psgc));

  const cities = loadDir(root, "cities").map((row) => {
    const psgc = parsePsgc(row.psgc10DigitCode, "city");
    return {
      psgc,
      regionPsgc: parsePsgc(row.regionCode, `city ${psgc} region`),
      provincePsgc: resolveProvincePsgc(row.provinceCode, knownProvinces),
      name: requiredString(row, "name", `city ${psgc}`),
      oldName: parseOptionalName(row.oldName),
      legacyCode: parseLegacyCode(row.code),
      kind: "city" as const,
      cityClass: parseCityClass(row.cityClass),
      incomeClassification: parseIncomeClassification(row.incomeClassification),
      isCapital: requiredBoolean(row, "isCapital", `city ${psgc}`),
      population2020: parseRequiredCensusCount(row.population2020),
      population2024: parseRequiredCensusCount(row.population2024),
    };
  });

  const municipalities = loadDir(root, "municipalities").map((row) => {
    const psgc = parsePsgc(row.psgc10DigitCode, "municipality");
    return {
      psgc,
      regionPsgc: parsePsgc(row.regionCode, `municipality ${psgc} region`),
      provincePsgc: resolveProvincePsgc(row.provinceCode, knownProvinces),
      name: requiredString(row, "name", `municipality ${psgc}`),
      oldName: parseOptionalName(row.oldName),
      legacyCode: parseLegacyCode(row.code),
      kind: "municipality" as const,
      cityClass: null,
      incomeClassification: parseIncomeClassification(row.incomeClassification),
      isCapital: requiredBoolean(row, "isCapital", `municipality ${psgc}`),
      population2020: parseRequiredCensusCount(row.population2020),
      population2024: parseRequiredCensusCount(row.population2024),
    };
  });

  const cityMunicipalities = [...cities, ...municipalities].sort((a, b) => a.psgc.localeCompare(b.psgc));
  const knownCities = new Set(cityMunicipalities.map((row) => row.psgc));

  const submunicipalities = loadDir(root, "submunicipalities").map((row) => {
    const psgc = parsePsgc(row.psgc10DigitCode, "submunicipality");
    const cityMunicipalityPsgc = parsePsgc(row.cityMunicipalityCode, `submunicipality ${psgc} city`);
    if (!knownCities.has(cityMunicipalityPsgc)) {
      throw new Error(`submunicipality ${psgc} city ${cityMunicipalityPsgc} is missing`);
    }
    return {
      psgc,
      regionPsgc: parsePsgc(row.regionCode, `submunicipality ${psgc} region`),
      cityMunicipalityPsgc,
      name: requiredString(row, "name", `submunicipality ${psgc}`),
      legacyCode: parseLegacyCode(row.code),
      population2020: parseRequiredCensusCount(row.population2020),
      population2024: parseRequiredCensusCount(row.population2024),
    };
  });

  const submunicipalitiesByCity = new Map<string, string[]>();
  for (const row of submunicipalities) {
    const list = submunicipalitiesByCity.get(row.cityMunicipalityPsgc) ?? [];
    list.push(row.psgc);
    submunicipalitiesByCity.set(row.cityMunicipalityPsgc, list);
  }

  const barangays = loadDir(root, "barangays").map((row) => {
    const psgc = parsePsgc(row.psgc10DigitCode, "barangay");
    const cityMunicipalityPsgc = parsePsgc(row.cityMunicipalityCode, `barangay ${psgc} city`);
    if (!knownCities.has(cityMunicipalityPsgc)) {
      throw new Error(`barangay ${psgc} city/municipality ${cityMunicipalityPsgc} is missing`);
    }
    return {
      psgc,
      regionPsgc: parsePsgc(row.regionCode, `barangay ${psgc} region`),
      provincePsgc: resolveProvincePsgc(row.provinceCode, knownProvinces),
      cityMunicipalityPsgc,
      submunicipalityPsgc: submunicipalityPsgcForBarangay(
        psgc,
        submunicipalitiesByCity.get(cityMunicipalityPsgc) ?? [],
      ),
      name: requiredString(row, "name", `barangay ${psgc}`),
      legacyCode: parseLegacyCode(row.code),
      urbanRural: parseUrbanRural(row.urbanRural),
      isPoblacion: requiredBoolean(row, "isPoblacion", `barangay ${psgc}`),
      population2020: parseCensusCount(row.population2020, { allowMissing: true }),
      population2024: parseRequiredCensusCount(row.population2024),
    };
  });

  return { regions, provinces, cityMunicipalities, submunicipalities, barangays };
}
