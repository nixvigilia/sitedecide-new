import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const text = readFileSync(join(root, "lib/map/mapbox-category-ids.ts"), "utf8");
const ids = [...text.matchAll(/"([a-z0-9_]+)"/g)].map((m) => m[1]);
const unique = [...new Set(ids)].sort((a, b) => a.localeCompare(b));
console.log(unique.join("\n"));
console.error(`count: ${unique.length}`);
