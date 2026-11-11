import { createRequire } from "node:module";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { parseFiesSheet } from "../lib/ph-labor/parse.ts";

const XLSX = createRequire("C:/Users/nix/package.json")("xlsx");
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const source = process.argv[2] ?? "C:/Users/nix/Downloads/Income/Table 1 - Copy.xlsx";
const wb = XLSX.readFile(source);
const rows = XLSX.utils.sheet_to_json(wb.Sheets["Table 1"], { header: 1, raw: false, defval: "" });
const parsed = parseFiesSheet(rows);
const out = join(root, "data/ph/psa/fies/family-income.json");
await mkdir(dirname(out), { recursive: true });
await writeFile(
  out,
  JSON.stringify(
    {
      title:
        "Table 1. Number of Families, Average Annual Family Income and Expenditure, by Region, Province, and HUC: 2021, 2023, and 2025P",
      sourceUrl: "https://openstat.psa.gov.ph/",
      areas: parsed,
    },
    null,
    2,
  ),
);
console.log(`Wrote ${parsed.length} areas to ${out}`);
