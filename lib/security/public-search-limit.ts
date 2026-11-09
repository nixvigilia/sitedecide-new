import "server-only";

import { Ratelimit } from "@upstash/ratelimit";

import { getRedis } from "@/lib/upstash/redis";

const memoryHits = new Map<string, number[]>();

function takeMemory(key: string, limit: number, windowMs: number) {
  const now = Date.now();
  const recent = (memoryHits.get(key) ?? []).filter((at) => now - at < windowMs);
  if (recent.length >= limit) {
    memoryHits.set(key, recent);
    return false;
  }
  recent.push(now);
  memoryHits.set(key, recent);
  return true;
}

function limiters() {
  const redis = getRedis();
  if (!redis) return null;
  return {
    suggestMinute: new Ratelimit({
      redis,
      prefix: "map:suggest:m",
      limiter: Ratelimit.slidingWindow(20, "60 s"),
    }),
    suggestHour: new Ratelimit({
      redis,
      prefix: "map:suggest:h",
      limiter: Ratelimit.slidingWindow(100, "60 m"),
    }),
    pin: new Ratelimit({
      redis,
      prefix: "map:pin",
      limiter: Ratelimit.slidingWindow(30, "60 s"),
    }),
  };
}

let cached: ReturnType<typeof limiters> | undefined;

function sharedLimiters() {
  if (cached === undefined) cached = limiters();
  return cached;
}

/** Shared cap for unauthenticated Mapbox calls. Without Upstash, production denies the call. */
export async function allowPublicMapSearch(ip: string | null, action: "suggest" | "pin") {
  const identity = ip && ip.length > 0 ? ip : "unknown";
  const limits = sharedLimiters();
  if (!limits) {
    if (process.env.NODE_ENV === "production") return false;
    if (action === "pin") return takeMemory(`${identity}:pin`, 30, 60_000);
    return takeMemory(`${identity}:suggest:m`, 20, 60_000) && takeMemory(`${identity}:suggest:h`, 100, 60 * 60_000);
  }
  if (action === "pin") return (await limits.pin.limit(identity)).success;
  const [minute, hour] = await Promise.all([
    limits.suggestMinute.limit(identity),
    limits.suggestHour.limit(identity),
  ]);
  return minute.success && hour.success;
}
