import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, readdir, readFile, stat, writeFile } from "node:fs/promises";
import { join } from "node:path";

import { PH_BARANGAYS_JSON_PATH, PH_DATA_DIR, PH_PSA_DATA_DIR } from "@/lib/ph/paths";

const STATE_DIR = join(process.cwd(), ".data");
const FINGERPRINT_PATH = join(STATE_DIR, "ph-r2-fingerprint.json");

const PSGC_ROOT = join(PH_DATA_DIR, "psgc", "Q3_2026");

export type PhDataFingerprint = {
  /** Fast digest of manifest + PSA + barangay file counts (no per-PSGC JSON reads). */
  digest: string;
  backedUpAt: string;
};

async function countFilesInDir(dir: string): Promise<number> {
  try {
    const entries = await readdir(dir);
    return entries.filter((name) => !name.startsWith(".")).length;
  } catch {
    return 0;
  }
}

/** O(folders) stats — avoids walking ~87k barangay JSON files on every git hook. */
export async function computePhDataFingerprint(): Promise<string | null> {
  if (!(await stat(PH_DATA_DIR).catch(() => null))) return null;

  const manifestPath = join(PSGC_ROOT, "manifest.json");
  if (!existsSync(manifestPath)) return null;

  const lines: string[] = [];
  const manifest = await readFile(manifestPath, "utf8");
  lines.push(`manifest\t${createHash("sha256").update(manifest).digest("hex")}`);

  for (const sub of ["provinces", "cities", "municipalities", "submunicipalities", "barangays"] as const) {
    const count = await countFilesInDir(join(PSGC_ROOT, sub));
    lines.push(`${sub}\t${count}`);
  }

  const psaFiles = [
    join(PH_PSA_DATA_DIR, "fies", "family-income.json"),
    join(PH_PSA_DATA_DIR, "ows", "regional-wages-2024-08.csv"),
    join(PH_PSA_DATA_DIR, "ows", "industry-wages-2024-08.csv"),
  ];
  for (const path of psaFiles) {
    if (!existsSync(path)) continue;
    const info = await stat(path);
    lines.push(`${path.slice(PH_DATA_DIR.length + 1)}\t${info.size}\t${info.mtimeMs}`);
  }

  if (existsSync(PH_BARANGAYS_JSON_PATH)) {
    const info = await stat(PH_BARANGAYS_JSON_PATH);
    lines.push(`ph-barangays.json\t${info.size}\t${info.mtimeMs}`);
  }

  return createHash("sha256").update(lines.join("\n"), "utf8").digest("hex");
}

export async function readPhDataFingerprint(): Promise<PhDataFingerprint | null> {
  try {
    const raw = await readFile(FINGERPRINT_PATH, "utf8");
    return JSON.parse(raw) as PhDataFingerprint;
  } catch {
    return null;
  }
}

export async function writePhDataFingerprint(digest: string) {
  await mkdir(STATE_DIR, { recursive: true });
  const value: PhDataFingerprint = { digest, backedUpAt: new Date().toISOString() };
  await writeFile(FINGERPRINT_PATH, `${JSON.stringify(value, null, 2)}\n`, "utf8");
}

export async function phDataNeedsR2Backup(): Promise<boolean> {
  const digest = await computePhDataFingerprint();
  if (!digest) return false;
  const saved = await readPhDataFingerprint();
  return saved?.digest !== digest;
}
