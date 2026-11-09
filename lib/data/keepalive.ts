import "server-only";

import { prisma } from "@/lib/prisma";

/** One round trip so an idle Supabase project records activity. */
export async function pingDatabase() {
  const rows = await prisma.$queryRaw<[{ ok: number }]>`select 1 as ok`;
  return rows[0]?.ok === 1;
}
