/**
 * Backs up `data/ph` to R2 when the on-disk tree changed since the last backup.
 * Used from pre-commit and pre-push; run manually with `pnpm ph:data:backup-if-changed`.
 */
import { config } from "dotenv";

import { computePhDataFingerprint, phDataNeedsR2Backup } from "@/lib/ph/backup-state";
import { resolvePhR2Credentials } from "@/lib/ph/r2";
import { uploadPhDataBackupToR2 } from "@/lib/ph/upload-backup";

config({ path: [".env.local", ".env"], quiet: true });

async function main() {
  if (process.env.SKIP_PH_R2_BACKUP === "1" || process.env.PH_R2_AUTO_BACKUP === "0") {
    process.exit(0);
  }

  if (!(await phDataNeedsR2Backup())) {
    process.exit(0);
  }

  if (!resolvePhR2Credentials()) {
    console.warn(
      "[ph:data] data/ph changed but R2 credentials are missing — hook continues. Set R2_ACCESS_KEY_ID / R2_SECRET_ACCESS_KEY or run pnpm ph:data:push.",
    );
    process.exit(0);
  }

  if (!(await computePhDataFingerprint())) {
    process.exit(0);
  }

  console.log("[ph:data] Changes under data/ph — uploading backup to R2…");
  await uploadPhDataBackupToR2();
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
