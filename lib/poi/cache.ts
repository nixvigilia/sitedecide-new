import "server-only";

import { connection } from "next/server";

type Entry = { expiresAt: number; value: Promise<unknown> };

const MAX_ENTRIES = 500;
const store = new Map<string, Entry>();

/**
 * Per-instance memo for provider calls. Serverless instances do not share it,
 * so it only saves repeat requests that land on the same warm instance.
 * Failed calls are evicted so the next request retries.
 */
export async function cached<T>(key: string, ttlMs: number, load: () => Promise<T>): Promise<T> {
  await connection();
  const now = Date.now();
  const hit = store.get(key);
  if (hit && hit.expiresAt > now) return hit.value as Promise<T>;

  const value = load();
  store.set(key, { expiresAt: now + ttlMs, value });
  value.catch(() => store.delete(key));

  if (store.size > MAX_ENTRIES) {
    for (const [staleKey, entry] of store) {
      if (entry.expiresAt <= now || store.size > MAX_ENTRIES) store.delete(staleKey);
      if (store.size <= MAX_ENTRIES) break;
    }
  }
  return value;
}

/** Coordinates rounded to about one meter so the same pin reuses its results. */
export function pointKey(latitude: number, longitude: number) {
  return `${latitude.toFixed(5)},${longitude.toFixed(5)}`;
}
