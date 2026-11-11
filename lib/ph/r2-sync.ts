import { createWriteStream } from "node:fs";
import { readFile } from "node:fs/promises";
import { mkdir, readdir, stat } from "node:fs/promises";
import { dirname, join, relative } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { AwsClient } from "aws4fetch";

import { PH_DATA_DIR } from "@/lib/ph/paths";
import {
  joinR2Key,
  phR2SyncPrefix,
  requirePhR2Credentials,
  resolvePhR2Bucket,
  r2SignedFetch,
} from "@/lib/ph/r2";

const CONCURRENCY = 24;
const LIST_PAGE_SIZE = 1000;

function contentTypeFor(filePath: string) {
  if (filePath.endsWith(".json")) return "application/json";
  if (filePath.endsWith(".csv")) return "text/csv";
  if (filePath.endsWith(".md")) return "text/markdown";
  return "application/octet-stream";
}

function parseListPage(xml: string) {
  const keys = [...xml.matchAll(/<Key>([^<]+)<\/Key>/g)].map((match) => match[1] ?? "").filter(Boolean);
  const truncated = /<IsTruncated>true<\/IsTruncated>/.test(xml);
  const token = xml.match(/<NextContinuationToken>([^<]+)<\/NextContinuationToken>/)?.[1];
  return { keys, truncated, continuationToken: token };
}

function listClient() {
  const credentials = requirePhR2Credentials();
  return new AwsClient({
    accessKeyId: credentials.accessKeyId,
    secretAccessKey: credentials.secretAccessKey,
    service: "s3",
    region: "auto",
  });
}

async function listObjectKeys(prefix: string) {
  const bucket = resolvePhR2Bucket();
  const keys: string[] = [];
  let continuationToken: string | undefined;

  do {
    const query = new URLSearchParams({
      "list-type": "2",
      prefix,
      "max-keys": String(LIST_PAGE_SIZE),
    });
    if (continuationToken) query.set("continuation-token", continuationToken);

    const listUrl = `${bucket.endpoint}/${bucket.bucket}?${query}`;
    const response = await listClient().fetch(listUrl, { method: "GET" });
    const xml = await response.text();
    if (!response.ok) {
      throw new Error(`R2 list failed (${response.status}) for prefix ${prefix}`);
    }
    const page = parseListPage(xml);
    keys.push(...page.keys);
    continuationToken = page.truncated ? page.continuationToken : undefined;
  } while (continuationToken);

  return keys;
}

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

async function runPool<T>(items: T[], worker: (item: T) => Promise<void>) {
  if (!items.length) return;
  let index = 0;
  const workers = Array.from({ length: Math.min(CONCURRENCY, items.length) }, async () => {
    while (index < items.length) {
      const current = items[index];
      index += 1;
      await worker(current);
    }
  });
  await Promise.all(workers);
}

function syncPrefixKey() {
  const bucket = resolvePhR2Bucket();
  const syncRoot = phR2SyncPrefix().replace(/\/+$/, "");
  return joinR2Key(bucket, syncRoot);
}

function localPathForR2Key(r2Key: string, listPrefix: string) {
  const suffix = r2Key.startsWith(`${listPrefix}/`) ? r2Key.slice(listPrefix.length + 1) : r2Key.slice(listPrefix.length);
  return join(PH_DATA_DIR, suffix);
}

function r2KeyForLocalFile(filePath: string, listPrefix: string) {
  const rel = relative(PH_DATA_DIR, filePath).split("\\").join("/");
  return `${listPrefix}/${rel}`;
}

export async function uploadPhDataTree() {
  if (!(await stat(PH_DATA_DIR).catch(() => null))) {
    throw new Error(`Missing ${PH_DATA_DIR}. Nothing to sync.`);
  }

  const listPrefix = syncPrefixKey();
  const files = await walkFiles(PH_DATA_DIR);
  let uploaded = 0;

  await runPool(files, async (filePath) => {
    const key = r2KeyForLocalFile(filePath, listPrefix);
    const body = await readFile(filePath);
    const response = await r2SignedFetch(key, {
      method: "PUT",
      body: new Uint8Array(body),
      headers: { "Content-Type": contentTypeFor(filePath) },
    });
    if (!response.ok) {
      throw new Error(`R2 upload failed (${response.status}) for ${key}`);
    }
    uploaded += 1;
    if (uploaded % 500 === 0) console.log(`Uploaded ${uploaded}/${files.length}…`);
  });

  console.log(`Synced ${uploaded} files to R2 under ${listPrefix}/`);
}

export async function downloadPhDataTree() {
  const listPrefix = syncPrefixKey();
  const keys = await listObjectKeys(`${listPrefix}/`);
  if (!keys.length) {
    throw new Error(`No objects found under R2 prefix ${listPrefix}/. Run ph:data:sync-push or ph:data:push.`);
  }

  let downloaded = 0;
  await runPool(keys, async (key) => {
    const response = await r2SignedFetch(key, { method: "GET" });
    if (!response.ok) {
      throw new Error(`R2 download failed (${response.status}) for ${key}`);
    }
    const target = localPathForR2Key(key, listPrefix);
    await mkdir(dirname(target), { recursive: true });
    if (!response.body) throw new Error(`Empty response for ${key}`);
    const readable = Readable.fromWeb(response.body as import("node:stream/web").ReadableStream);
    await pipeline(readable, createWriteStream(target));
    downloaded += 1;
    if (downloaded % 500 === 0) console.log(`Downloaded ${downloaded}/${keys.length}…`);
  });

  console.log(`Restored ${downloaded} files into ${PH_DATA_DIR}.`);
}
