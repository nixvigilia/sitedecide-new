import { computePhDataFingerprint, writePhDataFingerprint } from "@/lib/ph/backup-state";

async function main() {
  const digest = await computePhDataFingerprint();
  if (!digest) {
    console.error("No data/ph to fingerprint.");
    process.exit(1);
  }
  await writePhDataFingerprint(digest);
  console.log("Recorded PH data fingerprint (pre-commit will skip until data changes).");
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
