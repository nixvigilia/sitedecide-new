import { join } from "node:path";

/** Root for on-disk Philippine reference data (PSGC, PSA labor, barangay centroids). */
export const PH_DATA_DIR = join(process.cwd(), "data", "ph");

/** Canonical on-disk PSGC tree (PSA Classification API Q3_2026). */
export const PH_GEOGRAPHY_DATA_DIR = join(PH_DATA_DIR, "psgc", "Q3_2026");

/** PSA OpenSTAT / FIES / OWS extracts. */
export const PH_PSA_DATA_DIR = join(PH_DATA_DIR, "psa");

/** Barangay centroids (fish-and-bear/psgc → `scripts/build-ph-barangays.mjs`). */
export const PH_BARANGAYS_JSON_PATH = join(PH_DATA_DIR, "ph-barangays.json");
