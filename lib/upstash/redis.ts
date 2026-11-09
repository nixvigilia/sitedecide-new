import "server-only";

import { Redis } from "@upstash/redis";

let client: Redis | null | undefined;

export function getRedis() {
  if (client !== undefined) return client;
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  client = url && token ? Redis.fromEnv() : null;
  return client;
}
