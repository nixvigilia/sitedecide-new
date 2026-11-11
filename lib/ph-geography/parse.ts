export type PhCityClass = "cc" | "icc" | "huc";
export type PhCityMunicipalityKind = "city" | "municipality";
export type PhUrbanRural = "urban" | "rural";

export type PhRegionRecord = {
  psgc: string;
  name: string;
  regionName: string;
  legacyCode: string | null;
  population2020: number;
  population2024: number;
};

export type PhProvinceRecord = {
  psgc: string;
  regionPsgc: string;
  name: string;
  oldName: string | null;
  legacyCode: string | null;
  incomeClassification: string;
  population2020: number;
  population2024: number;
};

export type PhCityMunicipalityRecord = {
  psgc: string;
  regionPsgc: string;
  provincePsgc: string | null;
  name: string;
  oldName: string | null;
  legacyCode: string | null;
  kind: PhCityMunicipalityKind;
  cityClass: PhCityClass | null;
  incomeClassification: string | null;
  isCapital: boolean;
  population2020: number;
  population2024: number;
};

export type PhSubmunicipalityRecord = {
  psgc: string;
  regionPsgc: string;
  cityMunicipalityPsgc: string;
  name: string;
  legacyCode: string | null;
  population2020: number;
  population2024: number;
};

export type PhBarangayRecord = {
  psgc: string;
  regionPsgc: string;
  provincePsgc: string | null;
  cityMunicipalityPsgc: string;
  submunicipalityPsgc: string | null;
  name: string;
  legacyCode: string | null;
  urbanRural: PhUrbanRural;
  isPoblacion: boolean;
  population2020: number | null;
  population2024: number;
};

const CITY_CLASS = new Set<PhCityClass>(["cc", "icc", "huc"]);

export function parsePsgc(value: unknown, label: string): string {
  if (typeof value !== "string" || !/^\d{10}$/.test(value)) {
    throw new Error(`${label} is not a 10-digit PSGC: ${String(value)}`);
  }
  return value;
}

export function parseLegacyCode(value: unknown): string | null {
  if (value == null || value === "" || value === "Unavailable") return null;
  if (typeof value !== "string" || !/^\d{9}$/.test(value)) {
    throw new Error(`legacy code is not a 9-digit PSGC: ${String(value)}`);
  }
  return value;
}

export function parseCensusCount(value: unknown, { allowMissing = false } = {}): number | null {
  if (value === "-" || value === "" || value == null) {
    if (allowMissing) return null;
    throw new Error("census count is missing");
  }
  if (typeof value === "number" && Number.isFinite(value) && Number.isInteger(value) && value >= 0) {
    return value;
  }
  throw new Error(`census count is not a whole number: ${String(value)}`);
}

export function parseRequiredCensusCount(value: unknown): number {
  const count = parseCensusCount(value);
  if (count == null) throw new Error("census count is missing");
  return count;
}

export function parseIncomeClassification(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length ? trimmed : null;
}

export function parseOptionalName(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length ? trimmed : null;
}

export function parseCityClass(value: unknown): PhCityClass {
  if (typeof value !== "string") throw new Error("city class is missing");
  const cityClass = value.toLowerCase() as PhCityClass;
  if (!CITY_CLASS.has(cityClass)) throw new Error(`unknown city class: ${value}`);
  return cityClass;
}

export function parseUrbanRural(value: unknown): PhUrbanRural {
  if (value === "Urban") return "urban";
  if (value === "Rural") return "rural";
  throw new Error(`unknown urban/rural value: ${String(value)}`);
}

/** Keep a province FK only when the 10-digit code exists in `ph_provinces`. */
export function resolveProvincePsgc(
  value: unknown,
  knownProvincePsgc: ReadonlySet<string>,
): string | null {
  if (typeof value !== "string" || !/^\d{10}$/.test(value)) return null;
  return knownProvincePsgc.has(value) ? value : null;
}

/**
 * Manila districts are numbered in the last four PSGC digits (Tondo 1000, Malate 10000).
 * Barangay numbers continue past 99, so 1380601100 still belongs to Tondo 1380601000.
 */
export function submunicipalityPsgcForBarangay(
  barangayPsgc: string,
  districtPsgcInCity: readonly string[],
): string | null {
  const candidates = [...districtPsgcInCity].sort();
  let match: string | null = null;
  for (const code of candidates) {
    if (barangayPsgc >= code) match = code;
    else break;
  }
  return match;
}
