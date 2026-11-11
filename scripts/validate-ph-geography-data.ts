/**
 * Parses a data/api-style PSGC tree and prints counts (smoke test after fetch/repair).
 *
 *   pnpm validate:ph-geography
 *   pnpm validate:ph-geography -- data/ph/psgc/Q3_2026
 */
import { loadPhGeographyFromApi } from "@/lib/ph-geography/from-api";
import { PH_GEOGRAPHY_DATA_DIR } from "@/lib/ph-geography/paths";

const root = process.argv[2] ?? PH_GEOGRAPHY_DATA_DIR;
const started = Date.now();

const data = loadPhGeographyFromApi(root);
const elapsed = ((Date.now() - started) / 1000).toFixed(1);

console.log(
  JSON.stringify(
    {
      root,
      elapsedSeconds: Number(elapsed),
      regions: data.regions.length,
      provinces: data.provinces.length,
      cityMunicipalities: data.cityMunicipalities.length,
      submunicipalities: data.submunicipalities.length,
      barangays: data.barangays.length,
    },
    null,
    2,
  ),
);
