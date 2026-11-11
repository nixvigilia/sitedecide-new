import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";

import { PH_DATA_DIR } from "@/lib/ph/paths";

function tarExe() {
  return process.platform === "win32" ? "tar.exe" : "tar";
}

/** BSD tar on Windows treats `C:\…` in `-f` as a remote host; use relative `-f` and forward-slash `-C`. */
function tarPathArg(path: string) {
  return process.platform === "win32" ? path.replace(/\\/g, "/") : path;
}

/** Writes a gzip tarball of the entire `data/ph` tree. */
export function packPhDataDir(): string {
  const parent = dirname(PH_DATA_DIR);
  const label = "ph";
  if (!existsSync(PH_DATA_DIR)) {
    throw new Error(`Missing ${PH_DATA_DIR}. Nothing to pack.`);
  }

  const dir = mkdtempSync(join(tmpdir(), "sitedecide-ph-"));
  const archiveName = "ph-data.tar.gz";
  const archivePath = join(dir, archiveName);
  execFileSync(tarExe(), ["-czf", archiveName, "-C", tarPathArg(parent), label], { cwd: dir, stdio: "inherit" });
  return archivePath;
}

/** Extracts a tarball produced by {@link packPhDataDir} into `data/`. */
export function unpackPhDataArchive(archivePath: string) {
  const parent = dirname(PH_DATA_DIR);
  mkdirSync(parent, { recursive: true });
  const archiveDir = dirname(archivePath);
  const archiveName = basename(archivePath);
  execFileSync(tarExe(), ["-xzf", archiveName, "-C", tarPathArg(parent)], { cwd: archiveDir, stdio: "inherit" });
}

export function unpackPhDataBuffer(archive: Buffer) {
  const dir = mkdtempSync(join(tmpdir(), "sitedecide-ph-"));
  const archivePath = join(dir, "ph-data.tar.gz");
  try {
    writeFileSync(archivePath, archive);
    unpackPhDataArchive(archivePath);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

export function phGeographyManifestPath() {
  return join(PH_DATA_DIR, "psgc", "Q3_2026", "manifest.json");
}

export function hasLocalPhGeographyTree() {
  return existsSync(phGeographyManifestPath());
}
