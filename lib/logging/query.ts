import { connection } from "next/server";

import type { AppLogLevel, SecuritySeverity } from "@/lib/generated/prisma/enums";

export type SearchParams = Record<string, string | string[] | undefined>;

export function param(params: SearchParams, key: string) {
  const value = params[key];
  const first = Array.isArray(value) ? value[0] : value;
  return first?.trim() ?? "";
}

export function pageNumber(params: SearchParams) {
  const parsed = Number(param(params, "page"));
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : 1;
}

const SEVERITIES = new Set<SecuritySeverity>(["info", "low", "medium", "high", "critical"]);
const LEVELS = new Set<AppLogLevel>(["debug", "info", "warn", "error", "fatal"]);

export function severityParam(value: string): SecuritySeverity | undefined {
  return SEVERITIES.has(value as SecuritySeverity) ? (value as SecuritySeverity) : undefined;
}

export function levelParam(value: string): AppLogLevel | undefined {
  return LEVELS.has(value as AppLogLevel) ? (value as AppLogLevel) : undefined;
}

export function dateRange(params: SearchParams) {
  const from = parseDay(param(params, "from"));
  const to = parseDay(param(params, "to"));
  return {
    from: from ?? undefined,
    to: to ? new Date(to.getTime() + 24 * 60 * 60 * 1000) : undefined,
  };
}

function parseDay(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) ? null : date;
}

export async function windowStart(params: SearchParams) {
  await connection();
  const value = param(params, "window");
  const hours = value === "7d" ? 24 * 7 : value === "30d" ? 24 * 30 : 24;
  return new Date(Date.now() - hours * 60 * 60 * 1000);
}

export function withPage(pathname: string, params: SearchParams, page: number) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (key === "page") continue;
    const first = Array.isArray(value) ? value[0] : value;
    if (first) search.set(key, first);
  }
  if (page > 1) search.set("page", String(page));
  const query = search.toString();
  return query ? `${pathname}?${query}` : pathname;
}
