import { createHash } from "node:crypto";
import { mkdir, readFile, readdir, stat, writeFile } from "node:fs/promises";
import { join } from "node:path";

import { PH_DATA_DIR } from "@/lib/ph/paths";

const STATE_DIR = join(process.cwd(), ".data");
const FINGERPRINT_PATH = join(STATE_DIR, "ph-r2-fingerprint.json");

export type PhDataFingerprint = {
  /** Sha256 of sorted relative paths with size and mtime (ms). */
  digest: string;
  backedUpAt: string;
};

async function walkFiles(root: string): Promise<string[]> {
  const files: string[] = [];
  async function visit(dir: string) {
    const entries = await readdir(dir, { withFileTypes: true });
    for (const entry of entries) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) await visit(path);
      else if (entry.isFile()) files.push(path);
    }
  }
  await visit(root);
  return files;
}

export async function computePhDataFingerprint(): Promise<string | null> {
  if (!(await stat(PH_DATA_DIR).catch(() => null))) return null;

  const files = await walkFiles(PH_DATA_DIR);
  if (!files.length) return null;

  const lines: string[] = [];
  for (const file of files.sort()) {
    const info = await stat(file);
    const rel = file.slice(PH_DATA_DIR.length + 1).split("\\").join("/");
    lines.push(`${rel}\t${info.size}\t${info.mtimeMs}`);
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
