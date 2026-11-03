import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { purgeLogs } from "@/app/actions/admin";
import { AdminPageFallback } from "@/components/admin/admin-shell";
import { formatTimestamp, toneClass } from "@/components/admin/format";
import { Button } from "@/components/ui/button";
import { monitoringOverview } from "@/lib/data/logs";
import { param, windowStart, type SearchParams } from "@/lib/logging/query";

export const metadata: Metadata = { title: "Monitoring overview - SiteDecide" };

const WINDOWS = [
  { id: "24h", label: "24 hours" },
  { id: "7d", label: "7 days" },
  { id: "30d", label: "30 days" },
] as const;

export default function MonitoringOverviewPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  return (
    <Suspense fallback={<AdminPageFallback />}>
      <MonitoringOverviewContent searchParams={searchParams} />
    </Suspense>
  );
}

async function MonitoringOverviewContent({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const window = param(params, "window") === "7d" || param(params, "window") === "30d"
    ? param(params, "window")
    : "24h";
  const overview = await monitoringOverview(await windowStart(params));
  const cards = [
    { label: "Audit events", value: overview.auditEvents },
    { label: "Security events", value: overview.securityEvents },
    { label: "Failed authentication", value: overview.authFailures },
    { label: "Application errors", value: overview.applicationErrors },
    { label: "Critical incidents", value: overview.criticalIncidents },
  ];

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-primary">Overview</h1>
          <p className="text-sm text-slate">Counts for the selected window. Rows stay on the server.</p>
        </div>
        <div className="flex gap-2">
          {WINDOWS.map((item) => (
            <Button
              asChild
              key={item.id}
              size="sm"
              variant={window === item.id ? "default" : "outline"}
            >
              <Link href={item.id === "24h" ? "/admin/monitoring" : `/admin/monitoring?window=${item.id}`}>
                {item.label}
              </Link>
            </Button>
          ))}
        </div>
      </div>

      {param(params, "purged") === "1" ? (
        <p className="rounded-lg bg-surface-container-low px-3 py-2 text-sm text-primary">
          Retention purge finished.
        </p>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {cards.map((card) => (
          <div className="rounded-xl border border-primary/10 bg-white p-4" key={card.label}>
            <p className="text-xs font-semibold uppercase tracking-wide text-outline">{card.label}</p>
            <p className="mt-2 text-2xl font-bold text-primary">{card.value}</p>
          </div>
        ))}
      </div>

      <section className="grid gap-6 lg:grid-cols-3">
        <ActivityList
          rows={overview.recentAudit.map((row) => ({
            id: row.id,
            href: `/admin/monitoring/activity/${row.id}`,
            title: row.action,
            detail: row.actorId ?? "No actor",
            at: row.createdAt,
          }))}
          title="Recent audit"
        />
        <ActivityList
          rows={overview.recentSecurity.map((row) => ({
            id: row.id,
            href: `/admin/monitoring/security/${row.id}`,
            title: row.classification,
            detail: row.severity,
            tone: row.severity,
            at: row.createdAt,
          }))}
          title="Recent security"
        />
        <ActivityList
          rows={overview.recentErrors.map((row) => ({
            id: row.id,
            href: `/admin/monitoring/errors/${row.id}`,
            title: row.service,
            detail: row.message,
            tone: row.level,
            at: row.createdAt,
          }))}
          title="Recent errors"
        />
      </section>

      <form action={purgeLogs}>
        <Button type="submit" variant="outline">
          Purge expired logs
        </Button>
        <p className="mt-2 text-xs text-outline">
          Audit logs older than 365 days, security events older than 180 days, and application logs older than 30 days.
        </p>
      </form>
    </div>
  );
}

function ActivityList({
  title,
  rows,
}: {
  title: string;
  rows: { id: string; href: string; title: string; detail: string; at: Date; tone?: string }[];
}) {
  return (
    <section className="rounded-xl border border-primary/10 bg-white p-4">
      <h2 className="text-sm font-bold text-primary">{title}</h2>
      {rows.length === 0 ? (
        <p className="mt-3 text-sm text-outline">Nothing in this window.</p>
      ) : (
        <ul className="mt-3 flex flex-col gap-3">
          {rows.map((row) => (
            <li key={row.id}>
              <Link className="block hover:text-sky" href={row.href}>
                <span className="block text-sm font-semibold text-primary">{row.title}</span>
                <span className={`block truncate text-xs ${row.tone ? toneClass(row.tone) : "text-outline"}`}>
                  {row.detail}
                </span>
                <span className="block text-xs text-outline">{formatTimestamp(row.at)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
