import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { PH_GEOGRAPHY_DATA_DIR } from "@/lib/ph/paths";
import { cityMunicipalityPsgcFrom, regionPsgcFrom } from "@/lib/ph-geography/psa-classification";

const root = process.argv[2] ?? PH_GEOGRAPHY_DATA_DIR;

function recordsIn(value: unknown): Record<string, unknown>[] {
  if (Array.isArray(value)) return value as Record<string, unknown>[];
  if (value && typeof value === "object") return [value as Record<string, unknown>];
  throw new Error("expected a JSON object or array");
}

let submunicipalities = 0;
for (const file of readdirSync(join(root, "submunicipalities"))) {
  if (!file.endsWith(".json")) continue;
  const path = join(root, "submunicipalities", file);
  const rows = recordsIn(JSON.parse(readFileSync(path, "utf8")));
  const row = rows[0];
  if (typeof row.cityMunicipalityCode === "string" && row.cityMunicipalityCode.length === 10) continue;
  const psgc = String(row.psgc10DigitCode);
  row.cityMunicipalityCode = `${psgc.slice(0, 5)}00000`;
  writeFileSync(path, `${JSON.stringify([row], null, 2)}\n`, "utf8");
  submunicipalities += 1;
}

let barangays = 0;
for (const file of readdirSync(join(root, "barangays"))) {
  if (!file.endsWith(".json")) continue;
  const path = join(root, "barangays", file);
  const parsed: unknown = JSON.parse(readFileSync(path, "utf8"));
  const rows = recordsIn(parsed);
  const row = rows[0];
  const psgc = String(row.psgc10DigitCode);
  const regionCode = regionPsgcFrom(psgc);
  const cityMunicipalityCode = cityMunicipalityPsgcFrom(psgc, regionCode);
  const provinceCode = `${psgc.slice(0, 5)}00000`;
  const alreadyOk =
    Array.isArray(parsed) &&
    row.regionCode === regionCode &&
    row.provinceCode === provinceCode &&
    row.cityMunicipalityCode === cityMunicipalityCode;
  if (alreadyOk) continue;
  row.regionCode = regionCode;
  row.provinceCode = provinceCode;
  row.cityMunicipalityCode = cityMunicipalityCode;
  writeFileSync(path, `${JSON.stringify([row], null, 2)}\n`, "utf8");
  barangays += 1;
}
console.log(`Repaired ${submunicipalities} submunicipality and ${barangays} barangay files under ${root}`);
