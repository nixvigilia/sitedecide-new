import { hasLocalPhGeographyTree, unpackPhDataBuffer } from "@/lib/ph/archive";
import { downloadPhDataArchive } from "@/lib/ph/r2";

/**
 * Ensures `data/ph` exists locally. When PSGC staging is missing and `R2_STORAGE_URL` is set, pulls the archive.
 */
export async function ensurePhDataLocal(options?: { force?: boolean }) {
  if (!options?.force && hasLocalPhGeographyTree()) return;

  if (!process.env.R2_STORAGE_URL?.trim() && !process.env.PH_R2_PUBLIC_DATA_URL?.trim()) {
    throw new Error(
      "PSGC data is missing under data/ph. Run pnpm ph:data:pull, pnpm fetch:psgc, or set R2_STORAGE_URL.",
    );
  }

  console.log("Downloading PH reference data from R2…");
  const archive = await downloadPhDataArchive();
  unpackPhDataBuffer(archive);

  if (!hasLocalPhGeographyTree()) {
    throw new Error("R2 restore finished but data/ph/psgc/Q3_2026/manifest.json is still missing.");
  }
  console.log("PH reference data restored to data/ph.");
}
