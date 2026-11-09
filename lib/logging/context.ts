import "server-only";

import { headers } from "next/headers";

import type { RequestMeta } from "@/lib/logging/emit";

function clip(value: string | null | undefined, max: number): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return trimmed.length > max ? trimmed.slice(0, max) : trimmed;
}

export async function readRequestContext(actorId?: string | null): Promise<RequestMeta> {
  try {
    const headerList = await headers();
    const forwarded = headerList.get("x-forwarded-for");
    const ip = forwarded?.split(",")[0]?.trim() || headerList.get("x-real-ip");
    return {
      requestId: clip(headerList.get("x-request-id"), 64),
      ipAddress: clip(ip, 64),
      userAgent: clip(headerList.get("user-agent"), 512),
      actorId: actorId ?? null,
    };
  } catch {
    return {
      requestId: null,
      ipAddress: null,
      userAgent: null,
      actorId: actorId ?? null,
    };
  }
}
