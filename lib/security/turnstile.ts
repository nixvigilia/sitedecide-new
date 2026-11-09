import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";

import { cookies, headers } from "next/headers";
import { connection } from "next/server";

const COOKIE = "sd_address_ok";
const GRANT_MS = 30 * 60 * 1000;
const ACTION = "address_search";

function secret() {
  return process.env.TURNSTILE_SECRET ?? null;
}

export function turnstileConfigured() {
  return Boolean(process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY && secret());
}

function sign(payload: string) {
  const key = secret();
  if (!key) return null;
  return createHmac("sha256", key).update(payload).digest("base64url");
}

function sameSite(left: string, right: string) {
  const host = (value: string) => value.replace(/^www\./, "");
  return host(left) === host(right);
}

export async function hasAddressSearchGrant() {
  if (!turnstileConfigured()) return process.env.NODE_ENV !== "production";
  await connection();
  const raw = (await cookies()).get(COOKIE)?.value;
  if (!raw) return false;
  const [exp, sig] = raw.split(".");
  if (!exp || !sig) return false;
  const expected = sign(exp);
  if (!expected) return false;
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return false;
  return Number(exp) > Date.now();
}

async function grantAddressSearch() {
  const exp = String(Date.now() + GRANT_MS);
  const sig = sign(exp);
  if (!sig) return;
  await connection();
  try {
    (await cookies()).set(COOKIE, `${exp}.${sig}`, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: GRANT_MS / 1000,
    });
  } catch {
    // A failed grant cookie must not turn a passed challenge into a 500.
  }
}

async function requestHostname() {
  await connection();
  const headerList = await headers();
  const host = (headerList.get("x-forwarded-host") ?? headerList.get("host") ?? "").split(",")[0]?.trim() ?? "";
  return host.split(":")[0]?.toLowerCase() ?? "";
}

export async function verifyTurnstileToken(token: string | null | undefined, action: string) {
  if (!turnstileConfigured()) return process.env.NODE_ENV !== "production";
  if (!token || token.length > 2048) return false;

  const body = new URLSearchParams({
    secret: secret()!,
    response: token,
  });
  const response = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
    method: "POST",
    body,
  });
  if (!response.ok) return false;
  const result = (await response.json()) as { success?: boolean; action?: string; hostname?: string };
  if (result.success !== true || result.action !== action) return false;
  const hostname = (result.hostname ?? "").toLowerCase();
  return Boolean(hostname) && sameSite(hostname, await requestHostname());
}

/** A Turnstile token is single-use. After it passes, a short-lived cookie covers later keystrokes. */
export async function authorizePublicAddressSearch(token?: string | null) {
  try {
    if (await hasAddressSearchGrant()) return true;
    if (!(await verifyTurnstileToken(token, ACTION))) return false;
    if (turnstileConfigured()) await grantAddressSearch();
    return true;
  } catch {
    return false;
  }
}
