import { readFileSync } from "node:fs";
import { join } from "node:path";

import { packPhDataDir } from "@/lib/ph/archive";
import { computePhDataFingerprint, writePhDataFingerprint } from "@/lib/ph/backup-state";
import { resolvePhR2Config, uploadPhDataArchive } from "@/lib/ph/r2";
import { uploadPhDataTree } from "@/lib/ph/r2-sync";

function shouldSyncLooseFiles(options?: { syncLooseFiles?: boolean }) {
  if (options?.syncLooseFiles === true) return true;
  if (options?.syncLooseFiles === false) return false;
  return process.env.PH_R2_SYNC_FILES === "1";
}

/** Default: `ph-data.tar.gz` only (fast). Set `PH_R2_SYNC_FILES=1` or pass `syncLooseFiles` for per-file upload. */
export async function uploadPhDataBackupToR2(options?: { syncLooseFiles?: boolean }) {
  const archivePath = packPhDataDir();
  const archiveDir = join(archivePath, "..");
  try {
    const body = readFileSync(archivePath);
    await uploadPhDataArchive(body);
    const { objectKey } = resolvePhR2Config();
    console.log(`[ph:data] Uploaded archive ${objectKey} (${body.length} bytes).`);
    if (shouldSyncLooseFiles(options)) {
      console.log("[ph:data] PH_R2_SYNC_FILES — syncing loose files (slow)…");
      await uploadPhDataTree();
    }
    const digest = await computePhDataFingerprint();
    if (digest) await writePhDataFingerprint(digest);
  } finally {
    const { rmSync } = await import("node:fs");
    rmSync(archiveDir, { recursive: true, force: true });
  }
}
