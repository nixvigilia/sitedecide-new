const PSA_BASE = "https://classification.psa.gov.ph";

export type PsaPopulation = {
  year: number;
  population: string;
};

export type PsaPsgcRow = {
  code: string;
  area_name: string;
  correspondence_code: string;
  geographic_level: string;
  reg: number;
  prv: number;
  mun: number;
  bgy: number;
  old_name: string;
  city_class: string;
  income_classification: string;
  urban_rural: string;
  status: string;
  populations: PsaPopulation[];
};

type PsaPage = {
  count: number;
  next: string | null;
  results: PsaPsgcRow[];
};

export async function fetchPsaPsgcPages(
  version: string,
  resource: string,
  token: string,
  { pageSize = 5_000 }: { pageSize?: number } = {},
): Promise<PsaPsgcRow[]> {
  const rows: PsaPsgcRow[] = [];
  let page = 1;

  for (;;) {
    const url = new URL(`/psgc/${version}/${resource}`, PSA_BASE);
    url.searchParams.set("format", "json");
    url.searchParams.set("page_size", String(pageSize));
    url.searchParams.set("page", String(page));
    url.searchParams.set("token", token);

    const response = await fetch(url, {
      headers: { Accept: "application/json" },
    });
    if (!response.ok) {
      const body = await response.text();
      throw new Error(`PSA ${resource} page ${page}: HTTP ${response.status} ${body.slice(0, 200)}`);
    }

    const payload = (await response.json()) as PsaPage;
    rows.push(...payload.results);

    if (!payload.next) break;
    page += 1;
  }

  return rows;
}

export function normalizePsgc10(code: string, row: PsaPsgcRow): string {
  if (row.geographic_level === "Reg" && row.reg > 0) {
    return `${String(row.reg).padStart(2, "0")}00000000`;
  }
  const digits = code.replace(/\D/g, "");
  if (!digits.length) throw new Error(`PSGC code is empty for ${row.area_name}`);
  if (digits.length > 10) throw new Error(`PSGC code too long (${digits}) for ${row.area_name}`);
  return digits.padStart(10, "0");
}

export function regionPsgcFrom(psgc10: string): string {
  return `${psgc10.slice(0, 2)}00000000`;
}

export function provincePsgcFrom(psgc10: string): string {
  return `${psgc10.slice(0, 5)}00000`;
}

export function cityMunicipalityPsgcFrom(psgc10: string, regionPsgc?: string): string {
  if (regionPsgc === "1300000000" && psgc10.startsWith("13806")) {
    return "1380600000";
  }
  return `${psgc10.slice(0, 7)}000`;
}

export function parseLegacyCode(correspondence: string): string | null {
  const trimmed = correspondence.trim();
  if (!trimmed) return null;
  const digits = trimmed.replace(/\D/g, "");
  if (!digits.length) return null;
  if (digits.length > 9) return digits.slice(0, 9);
  return digits.padStart(9, "0");
}

export function populationForYear(row: PsaPsgcRow, year: 2015 | 2020 | 2024): number | null {
  const hit = row.populations.find((entry) => entry.year === year);
  if (!hit) return null;
  const digits = hit.population.replace(/[\s,]/g, "");
  if (!digits.length) return null;
  const value = Number(digits);
  if (!Number.isFinite(value) || value < 0) return null;
  return Math.round(value);
}

export function requiredPopulation(row: PsaPsgcRow, year: 2020 | 2024, label: string): number {
  const value = populationForYear(row, year);
  if (value == null) throw new Error(`${label} is missing population for ${year}`);
  return value;
}

export function apiUrbanRural(value: string): "Urban" | "Rural" | null {
  if (value === "U") return "Urban";
  if (value === "R") return "Rural";
  return null;
}

export function apiCityClass(value: string): string | null {
  const trimmed = value.trim();
  return trimmed.length ? trimmed.toUpperCase() : null;
}

export function apiIncomeClassification(value: string): string {
  return value.trim();
}
