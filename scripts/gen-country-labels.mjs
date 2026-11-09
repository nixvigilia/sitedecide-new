import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const countriesSource = fs.readFileSync(path.join(root, "lib/map/countries.ts"), "utf8");
const block = countriesSource.match(/ISO_COUNTRY_CODES = \[([\s\S]*?)\] as const/);
if (!block) throw new Error("ISO_COUNTRY_CODES not found");
const codes = [...block[1].matchAll(/"([A-Z]{2})"/g)].map((match) => match[1]);
const display = new Intl.DisplayNames(["en"], { type: "region" });
const lines = codes.map((code) => `  ${JSON.stringify(code)}: ${JSON.stringify(display.of(code))},`);
const out = `/** English region names (CLDR). Fixed labels avoid SSR/client Intl mismatches. */\nexport const COUNTRY_LABELS_EN: Record<string, string> = {\n${lines.join("\n")}\n};\n`;
fs.writeFileSync(path.join(root, "lib/map/country-labels.en.ts"), out);
console.log(`Wrote ${codes.length} labels`);
