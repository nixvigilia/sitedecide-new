import { join } from "node:path";

/**
 * Barangay centroids JSON (fish-and-bear/psgc → `scripts/build-ph-barangays.mjs`).
 * Kept separate from {@link ./paths} so the app bundle does not trace the full PSGC tree.
 */
export const PH_BARANGAYS_JSON_PATH = join(process.cwd(), "data", "ph", "ph-barangays.json");
