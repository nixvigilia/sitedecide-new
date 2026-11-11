/**
 * Pack, upload, or download the `data/ph` tree via Cloudflare R2 (S3-compatible).
 *
 *   pnpm ph:data:push        — ph-data.tar.gz only (default; fast)
 *   pnpm ph:data:pull        — download tar.gz and extract
 *   pnpm ph:data:publish     — tar.gz + loose ph/… (slow; optional)
 *   pnpm ph:data:sync-push   — loose files only
 *   pnpm ph:data:sync-pull   — download loose files only
 */
import { config } from "dotenv";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { unpackPhDataArchive } from "@/lib/ph/archive";
import { downloadPhDataArchive, resolvePhR2Config } from "@/lib/ph/r2";
import { downloadPhDataTree, uploadPhDataTree } from "@/lib/ph/r2-sync";
import { uploadPhDataBackupToR2 } from "@/lib/ph/upload-backup";

config({ path: [".env.local", ".env"], quiet: true });

const command = process.argv[2];

async function pull() {
  const archive = await downloadPhDataArchive();
  const dir = mkdtempSync(join(tmpdir(), "sitedecide-ph-pull-"));
  const archivePath = join(dir, "ph-data.tar.gz");
  try {
    writeFileSync(archivePath, archive);
    unpackPhDataArchive(archivePath);
    const { objectKey } = resolvePhR2Config();
    console.log(`Restored data/ph from R2 object ${objectKey} (${archive.length} bytes).`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

async function push() {
  await uploadPhDataBackupToR2();
}

async function publish() {
  await uploadPhDataBackupToR2({ syncLooseFiles: true });
}

function printHelp() {
  console.log(`Usage: tsx scripts/ph-data-r2.ts <push|pull|sync-push|sync-pull|publish>`);
}

async function main() {
  if (command === "pull") await pull();
  else if (command === "push") await push();
  else if (command === "sync-push") await uploadPhDataTree();
  else if (command === "sync-pull") await downloadPhDataTree();
  else if (command === "publish") await publish();
  else {
    printHelp();
    process.exit(command ? 1 : 0);
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
