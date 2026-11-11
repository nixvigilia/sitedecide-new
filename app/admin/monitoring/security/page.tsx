import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { AdminPageFallback } from "@/components/admin/admin-shell";
import { formatTimestamp, toneClass } from "@/components/admin/format";
import { Pagination } from "@/components/admin/pagination";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { listSecurityEvents } from "@/lib/data/logs";
import { dateRange, pageNumber, param, severityParam, type SearchParams } from "@/lib/logging/query";

export const metadata: Metadata = { title: "Security monitoring - SiteDecide" };

export default function SecurityMonitoringPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  return (
    <Suspense fallback={<AdminPageFallback />}>
      <SecurityMonitoringContent searchParams={searchParams} />
    </Suspense>
  );
}

async function SecurityMonitoringContent({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const range = dateRange(params);
  const result = await listSecurityEvents({
    actorId: param(params, "actor") || undefined,
    severity: severityParam(param(params, "severity")),
    classification: param(params, "classification") || undefined,
    from: range.from,
    to: range.to,
    page: pageNumber(params),
  });

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-8 sm:px-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-primary">Security monitoring</h1>
        <p className="text-sm text-slate">
          Failed checks and abuse signals. A single invalid request stays low severity. Times and date
          filters use Philippine time (PHT).
        </p>
      </div>
      <form className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6" method="get">
        <Input defaultValue={param(params, "actor")} name="actor" placeholder="User ID" />
        <Input defaultValue={param(params, "classification")} name="classification" placeholder="Classification" />
        <select
          className="h-11 rounded-lg border border-slate/20 bg-white px-3 text-sm text-primary"
          defaultValue={param(params, "severity")}
          name="severity"
        >
          <option value="">All severities</option>
          {["info", "low", "medium", "high", "critical"].map((level) => (
            <option key={level} value={level}>
              {level}
            </option>
          ))}
        </select>
        <Input defaultValue={param(params, "from")} name="from" type="date" />
        <Input defaultValue={param(params, "to")} name="to" type="date" />
        <Button size="sm" type="submit">
          Filter
        </Button>
      </form>
      <div className="overflow-x-auto rounded-xl border border-primary/10 bg-white">
        <table className="w-full min-w-[52rem] text-left text-sm">
          <thead className="border-b border-primary/10 text-xs uppercase tracking-wide text-outline">
            <tr>
              <th className="px-3 py-2 font-semibold">Time</th>
              <th className="px-3 py-2 font-semibold">Severity</th>
              <th className="px-3 py-2 font-semibold">Classification</th>
              <th className="px-3 py-2 font-semibold">Actor</th>
              <th className="px-3 py-2 font-semibold">IP</th>
            </tr>
          </thead>
          <tbody>
            {result.rows.length === 0 ? (
              <tr>
                <td className="px-3 py-6 text-outline" colSpan={5}>
                  No security events match these filters.
                </td>
              </tr>
            ) : (
              result.rows.map((row) => (
                <tr className="border-t border-primary/6" key={row.id}>
                  <td className="px-3 py-2 whitespace-nowrap text-slate">{formatTimestamp(row.createdAt)}</td>
                  <td className={`px-3 py-2 uppercase ${toneClass(row.severity)}`}>{row.severity}</td>
                  <td className="px-3 py-2">
                    <Link className="font-medium text-primary hover:text-sky" href={`/admin/monitoring/security/${row.id}`}>
                      {row.classification}
                    </Link>
                  </td>
                  <td className="px-3 py-2 font-mono text-xs text-slate">{row.actorId ?? "—"}</td>
                  <td className="px-3 py-2 font-mono text-xs text-slate">{row.ipAddress ?? "—"}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      <Pagination
        page={result.page}
        pageSize={result.pageSize}
        params={params}
        pathname="/admin/monitoring/security"
        total={result.total}
      />
    </div>
  );
}
