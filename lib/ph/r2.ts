import { AwsClient } from "aws4fetch";

export const PH_R2_OBJECT_KEY = "ph-data.tar.gz";
export const PH_R2_SYNC_PREFIX = "ph";

export type PhR2Bucket = {
  endpoint: string;
  bucket: string;
  /** Optional path prefix inside the bucket from R2_STORAGE_URL (e.g. `backups`). */
  keyPrefix: string;
};

export type PhR2Config = PhR2Bucket & {
  /** Full object key inside the bucket (may include a path prefix from R2_STORAGE_URL). */
  objectKey: string;
};

export type PhR2Credentials = {
  accessKeyId: string;
  secretAccessKey: string;
};

function trimSlash(value: string) {
  return value.replace(/\/+$/, "");
}

/** Parses `R2_STORAGE_URL` like `https://<account>.r2.cloudflarestorage.com/<bucket>[/optional/prefix]`. */
export function resolvePhR2Bucket(): PhR2Bucket {
  const base = process.env.R2_STORAGE_URL?.trim();
  if (!base) {
    throw new Error("R2_STORAGE_URL is not set.");
  }

  const url = new URL(base);
  const segments = url.pathname.replace(/^\/+|\/+$/g, "").split("/").filter(Boolean);
  const bucket = segments[0];
  if (!bucket) {
    throw new Error("R2_STORAGE_URL must include the bucket name in the path (e.g. …/sitedecide).");
  }

  return {
    endpoint: trimSlash(`${url.protocol}//${url.host}`),
    bucket,
    keyPrefix: segments.slice(1).join("/"),
  };
}

export function joinR2Key(bucket: PhR2Bucket, ...parts: string[]) {
  return [bucket.keyPrefix, ...parts].filter((part) => part.length > 0).join("/");
}

export function resolvePhR2Config(): PhR2Config {
  const bucket = resolvePhR2Bucket();
  const objectName = process.env.PH_R2_OBJECT_KEY?.trim() || PH_R2_OBJECT_KEY;
  return {
    ...bucket,
    objectKey: joinR2Key(bucket, objectName),
  };
}

export function phR2SyncPrefix(): string {
  const fromEnv = process.env.PH_R2_SYNC_PREFIX?.trim();
  return fromEnv || PH_R2_SYNC_PREFIX;
}

export function resolvePhR2Credentials(): PhR2Credentials | null {
  const accessKeyId = process.env.R2_ACCESS_KEY_ID?.trim();
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY?.trim();
  if (!accessKeyId || !secretAccessKey) return null;
  return { accessKeyId, secretAccessKey };
}

export function requirePhR2Credentials(): PhR2Credentials {
  const credentials = resolvePhR2Credentials();
  if (!credentials) {
    throw new Error("R2_ACCESS_KEY_ID and R2_SECRET_ACCESS_KEY are required.");
  }
  return credentials;
}

export function phR2ObjectUrl(bucket: PhR2Bucket, objectKey: string) {
  return `${bucket.endpoint}/${bucket.bucket}/${objectKey}`;
}

function awsClient(credentials: PhR2Credentials) {
  return new AwsClient({
    accessKeyId: credentials.accessKeyId,
    secretAccessKey: credentials.secretAccessKey,
    service: "s3",
    region: "auto",
  });
}

export async function r2SignedFetch(
  objectKey: string,
  init: RequestInit & { method: string },
  credentials = requirePhR2Credentials(),
) {
  const bucket = resolvePhR2Bucket();
  const url = phR2ObjectUrl(bucket, objectKey);
  return awsClient(credentials).fetch(url, init);
}

export async function downloadPhDataArchive(): Promise<Buffer> {
  const publicUrl = process.env.PH_R2_PUBLIC_DATA_URL?.trim();
  if (publicUrl) {
    const response = await fetch(publicUrl);
    if (!response.ok) {
      throw new Error(`PH_R2_PUBLIC_DATA_URL failed (${response.status}): ${publicUrl}`);
    }
    return Buffer.from(await response.arrayBuffer());
  }

  const bucket = resolvePhR2Bucket();
  const { objectKey } = resolvePhR2Config();
  const objectUrl = phR2ObjectUrl(bucket, objectKey);
  const credentials = resolvePhR2Credentials();

  if (credentials) {
    const response = await awsClient(credentials).fetch(objectUrl, { method: "GET" });
    if (!response.ok) {
      throw new Error(`R2 download failed (${response.status}) for ${objectKey}`);
    }
    return Buffer.from(await response.arrayBuffer());
  }

  const response = await fetch(objectUrl);
  if (!response.ok) {
    throw new Error(
      `R2 download failed (${response.status}). Set R2_ACCESS_KEY_ID and R2_SECRET_ACCESS_KEY, or PH_R2_PUBLIC_DATA_URL.`,
    );
  }
  return Buffer.from(await response.arrayBuffer());
}

export async function uploadPhDataArchive(body: Buffer): Promise<void> {
  const { objectKey } = resolvePhR2Config();
  const response = await r2SignedFetch(objectKey, {
    method: "PUT",
    body: new Uint8Array(body),
    headers: {
      "Content-Type": "application/gzip",
    },
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(`R2 upload failed (${response.status}) for ${objectKey}${detail ? `: ${detail}` : ""}`);
  }
}
