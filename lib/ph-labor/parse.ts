/** Shared name cleanup for PSA FIES and OWS labels. */

export type PhFamilyIncomeLevelName = "region" | "province" | "city";

export type FiesYearFigures = {
  families: number;
  averageIncomePhp: number;
  averageExpenditurePhp: number;
};

export type ParsedFiesArea = {
  level: PhFamilyIncomeLevelName;
  /** Label with footnote marks removed, suitable for display before PSGC matching. */
  label: string;
  /** Normalized name used to match a PSGC row. */
  matchName: string;
  /** Parent region label from the table, when this row is not itself a region. */
  regionLabel: string | null;
  variant: "default" | "including-sulu" | "excluding-sulu";
  years: Partial<Record<2021 | 2023 | 2025, FiesYearFigures>>;
};

const REGION_LABELS: { pattern: RegExp; regionName: string }[] = [
  { pattern: /national capital region/i, regionName: "National Capital Region" },
  { pattern: /cordillera administrative region/i, regionName: "Cordillera Administrative Region" },
  { pattern: /mimaropa/i, regionName: "MIMAROPA" },
  { pattern: /bangsamoro/i, regionName: "Bangsamoro Autonomous Region In Muslim Mindanao" },
  { pattern: /(^nir\b|negros island region)/i, regionName: "Negros Island Region" },
  { pattern: /\b(caraga|region xiii)\b/i, regionName: "Region XIII" },
  { pattern: /region\s+iv-a\b/i, regionName: "Region IV-A" },
  { pattern: /region\s+iva\b/i, regionName: "Region IV-A" },
  { pattern: /region\s+i\b/i, regionName: "Region I" },
  { pattern: /region\s+ii\b/i, regionName: "Region II" },
  { pattern: /region\s+iii\b/i, regionName: "Region III" },
  { pattern: /region\s+v\b/i, regionName: "Region V" },
  { pattern: /region\s+vi\b/i, regionName: "Region VI" },
  { pattern: /region\s+vii\b/i, regionName: "Region VII" },
  { pattern: /region\s+viii\b/i, regionName: "Region VIII" },
  { pattern: /region\s+ix\b/i, regionName: "Region IX" },
  { pattern: /region\s+x\b/i, regionName: "Region X" },
  { pattern: /region\s+xi\b/i, regionName: "Region XI" },
  { pattern: /region\s+xii\b/i, regionName: "Region XII" },
];

export function cleanFiesLabel(value: string) {
  return value
    .replace(/\d+\//g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function normalizePhPlaceName(value: string) {
  return value
    .replace(/\uFFFD/g, "n")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/\d+\//g, "")
    .replace(/\(excluding[\s\S]*$/i, "")
    .replace(/\(including[\s\S]*$/i, "")
    .replace(/^city of\s+/, "")
    .replace(/\s+city$/, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** PSGC `regionName` for an FIES or OWS region label. */
export function psgcRegionName(label: string): string | null {
  const cleaned = label.replace(/^\.+/, "").trim();
  const head = cleaned.split(" - ")[0]?.trim() ?? cleaned;
  if (/^mimaropa region$/i.test(head)) return "MIMAROPA";
  for (const entry of REGION_LABELS) {
    if (entry.pattern.test(head) || entry.pattern.test(cleaned)) return entry.regionName;
  }
  return null;
}

export function industryKeyFromLabel(label: string) {
  return label
    .replace(/^\.+/, "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function parseCount(value: unknown): number | null {
  if (value == null) return null;
  const text = String(value).replace(/,/g, "").trim();
  if (!text || text === "-" || text === "…") return null;
  const parsed = Number(text);
  if (!Number.isFinite(parsed)) return null;
  return Math.round(parsed * 1000);
}

function variantOf(label: string): ParsedFiesArea["variant"] {
  if (/including province of sulu/i.test(label)) return "including-sulu";
  if (/excluding province of sulu/i.test(label)) return "excluding-sulu";
  return "default";
}

function isCityLabel(label: string) {
  const cleaned = cleanFiesLabel(label);
  if (/^pateros$/i.test(cleaned)) return true;
  if (/\(excluding\b/i.test(label)) return false;
  return /\bcity\b/i.test(cleaned);
}

function isSkippableLabel(label: string) {
  const trimmed = label.trim();
  if (!trimmed) return true;
  if (/^philippines$/i.test(trimmed)) return true;
  if (/^region, province, and huc$/i.test(trimmed)) return true;
  if (/^table 1\b/i.test(trimmed)) return true;
  if (/^\d+\//.test(trimmed)) return true;
  return false;
}

/**
 * Parse PSA FIES Table 1 rows (header row included).
 * Columns: name, families 2021/2023/2025, income 2021/2023/2025, expenditure 2021/2023/2025.
 */
export function parseFiesSheet(rows: readonly (readonly unknown[])[]): ParsedFiesArea[] {
  const parsed: ParsedFiesArea[] = [];
  let regionLabel: string | null = null;

  for (const row of rows) {
    const raw = String(row[1] ?? "");
    if (isSkippableLabel(raw)) continue;
    const label = cleanFiesLabel(raw);
    if (!label) continue;

    const years: ParsedFiesArea["years"] = {};
    const yearColumns: { year: 2021 | 2023 | 2025; families: number; income: number; expenditure: number }[] = [
      { year: 2021, families: 2, income: 5, expenditure: 8 },
      { year: 2023, families: 3, income: 6, expenditure: 9 },
      { year: 2025, families: 4, income: 7, expenditure: 10 },
    ];
    for (const column of yearColumns) {
      const families = parseCount(row[column.families]);
      const averageIncomePhp = parseCount(row[column.income]);
      const averageExpenditurePhp = parseCount(row[column.expenditure]);
      if (families == null || averageIncomePhp == null || averageExpenditurePhp == null) continue;
      years[column.year] = { families, averageIncomePhp, averageExpenditurePhp };
    }
    if (!Object.keys(years).length) continue;

    const regionName = psgcRegionName(label);
    if (regionName && !isCityLabel(raw)) {
      regionLabel = label;
      parsed.push({
        level: "region",
        label,
        matchName: regionName,
        regionLabel: null,
        variant: variantOf(raw),
        years,
      });
      continue;
    }

    const level: PhFamilyIncomeLevelName = isCityLabel(raw) ? "city" : "province";
    parsed.push({
      level,
      label: label.replace(/\s*\([^)]*\)\s*/g, " ").replace(/\s+/g, " ").trim(),
      matchName: normalizePhPlaceName(label),
      regionLabel,
      variant: variantOf(raw),
      years,
    });
  }

  return parsed;
}

/**
 * Sulu is in BARMM for 2021 and 2023, and in Region IX for the 2025 preliminary estimates.
 * Duplicate region rows are the including/excluding variants of that move.
 */
export function selectFiesVariant<T extends { variant: ParsedFiesArea["variant"]; label: string }>(
  year: number,
  rows: readonly T[],
): T | null {
  if (!rows.length) return null;
  if (rows.length === 1) return rows[0];
  const barmm = rows.some((row) => /bangsamoro/i.test(row.label));
  const suluInside = barmm ? year < 2025 : year >= 2025;
  const want = suluInside ? "including-sulu" : "excluding-sulu";
  return rows.find((row) => row.variant === want) ?? rows[0];
}
