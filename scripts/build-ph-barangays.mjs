/**
 * Builds data/ph/ph-barangays.json.
 *
 * Inputs, downloaded ahead of time into the temp directory:
 * - psgc-barangays.json, psgc-cities.json, and psgc-provinces.json from fish-and-bear/psgc
 *   (PSA PSGC Q1 2026 names, 2024 Census of Population by barangay, and
 *   HDX/OCHA November 2023 centroids)
 *
 * A barangay is kept only when that file has a population and a coordinate.
 * The population is the whole barangay as of 1 July 2024.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const temp = process.env.TEMP;
const barangays = JSON.parse(readFileSync(`${temp}/psgc-barangays.json`, "utf8"));
const cities = JSON.parse(readFileSync(`${temp}/psgc-cities.json`, "utf8"));
const provinces = JSON.parse(readFileSync(`${temp}/psgc-provinces.json`, "utf8"));
const cityByCode = new Map(cities.map((city) => [city.psgc_code, city]));
const provinceByCode = new Map(provinces.map((province) => [province.psgc_code, province]));

let written = 0;
let missed = 0;
const rows = [];

for (const barangay of barangays) {
  const coordinate = barangay.coordinate;
  const population = Number(barangay.population);
  if (!coordinate || !Number.isFinite(population)) {
    missed++;
    continue;
  }
  written++;
  const city = cityByCode.get(barangay.city_code);
  const province = provinceByCode.get(barangay.province_code);
  rows.push([
    barangay.psgc_code,
    barangay.name,
    city?.name ?? "",
    province?.name ?? "",
    Math.round(coordinate.latitude * 1e6) / 1e6,
    Math.round(coordinate.longitude * 1e6) / 1e6,
    population,
  ]);
}

rows.sort((a, b) => String(a[0]).localeCompare(String(b[0])));
const output = {
  censusYear: 2024,
  rows,
};
const target = resolve("data/ph/ph-barangays.json");
writeFileSync(target, JSON.stringify(output));
console.log({
  barangays: barangays.length,
  written,
  missed,
  bytes: JSON.stringify(output).length,
});
