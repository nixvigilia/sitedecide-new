/**
 * Compare two data/api-style PSGC trees by code and population.
 *
 *   pnpm compare:ph-geography
 */
import { loadPhGeographyFromApi } from "@/lib/ph-geography/from-api";
import { PH_GEOGRAPHY_DATA_DIR } from "@/lib/ph-geography/paths";

const baseline = process.argv[2] ?? PH_GEOGRAPHY_DATA_DIR;
const candidate = process.argv[3] ?? PH_GEOGRAPHY_DATA_DIR;

type Row = { psgc: string; name: string; p2020: number | null; p2024: number };

function indexBarangays(root: string): Map<string, Row> {
  const data = loadPhGeographyFromApi(root);
  return new Map(
    data.barangays.map((row) => [
      row.psgc,
      { psgc: row.psgc, name: row.name, p2020: row.population2020, p2024: row.population2024 },
    ]),
  );
}

function summarizeLevel(
  label: string,
  base: ReturnType<typeof loadPhGeographyFromApi>,
  next: ReturnType<typeof loadPhGeographyFromApi>,
) {
  const key = (rows: { psgc: string }[]) => new Set(rows.map((r) => r.psgc));
  const pick =
    label === "regions"
      ? (d: ReturnType<typeof loadPhGeographyFromApi>) => d.regions
      : label === "provinces"
        ? (d: ReturnType<typeof loadPhGeographyFromApi>) => d.provinces
        : label === "cities/municipalities"
          ? (d: ReturnType<typeof loadPhGeographyFromApi>) => d.cityMunicipalities
          : label === "submunicipalities"
            ? (d: ReturnType<typeof loadPhGeographyFromApi>) => d.submunicipalities
            : (d: ReturnType<typeof loadPhGeographyFromApi>) => d.barangays;

  const a = key(pick(base));
  const b = key(pick(next));
  const added = [...b].filter((code) => !a.has(code));
  const removed = [...a].filter((code) => !b.has(code));
  return { countA: a.size, countB: b.size, added: added.length, removed: removed.length, addedSample: added.slice(0, 5), removedSample: removed.slice(0, 5) };
}

const base = loadPhGeographyFromApi(baseline);
const next = loadPhGeographyFromApi(candidate);

const levels = ["regions", "provinces", "cities/municipalities", "submunicipalities", "barangays"] as const;
const levelSummary = Object.fromEntries(levels.map((level) => [level, summarizeLevel(level, base, next)]));

const baseBgy = indexBarangays(baseline);
const nextBgy = indexBarangays(candidate);
const pop2024Changes: Array<{ psgc: string; name: string; from: number; to: number; delta: number }> = [];
for (const [psgc, row] of nextBgy) {
  const prev = baseBgy.get(psgc);
  if (!prev || prev.p2024 === row.p2024) continue;
  pop2024Changes.push({
    psgc,
    name: row.name,
    from: prev.p2024,
    to: row.p2024,
    delta: row.p2024 - prev.p2024,
  });
}
pop2024Changes.sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));

console.log(
  JSON.stringify(
    {
      baseline,
      candidate,
      levels: levelSummary,
      barangayPopulation2024Changes: pop2024Changes.length,
      topPopulation2024Changes: pop2024Changes.slice(0, 15),
    },
    null,
    2,
  ),
);
