import { timingSafeEqual } from "node:crypto";

import { pingDatabase } from "@/lib/data/keepalive";

function isAuthorized(request: Request) {
  const secret = process.env.CRON_SECRET;
  const header = request.headers.get("authorization");
  if (!secret || !header) return false;

  const expected = Buffer.from(`Bearer ${secret}`);
  const actual = Buffer.from(header);
  if (expected.length !== actual.length) return false;
  return timingSafeEqual(expected, actual);
}

/** Weekly keep-alive. Vercel calls this with Authorization: Bearer $CRON_SECRET. */
export async function GET(request: Request) {
  if (!isAuthorized(request)) {
    return Response.json({ ok: false }, { status: 401 });
  }

  const ok = await pingDatabase();
  if (!ok) {
    return Response.json({ ok: false }, { status: 500 });
  }

  return Response.json({ ok: true });
}
