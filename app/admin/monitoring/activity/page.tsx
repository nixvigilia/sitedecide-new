import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { AdminPageFallback } from "@/components/admin/admin-shell";
import { formatTimestamp } from "@/components/admin/format";
import { Pagination } from "@/components/admin/pagination";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { listAuditLogs } from "@/lib/data/logs";
import { dateRange, pageNumber, param, type SearchParams } from "@/lib/logging/query";

export const metadata: Metadata = { title: "Activity logs - SiteDecide" };

export default function ActivityLogsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  return (
    <Suspense fallback={<AdminPageFallback />}>
      <ActivityLogsContent searchParams={searchParams} />
    </Suspense>
  );
}

async function ActivityLogsContent({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const range = dateRange(params);
  const result = await listAuditLogs({
    actorId: param(params, "actor") || undefined,
    action: param(params, "action") || undefined,
    resourceType: param(params, "resource") || undefined,
    resourceId: param(params, "resourceId") || undefined,
    from: range.from,
    to: range.to,
    page: pageNumber(params),
  });

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-8 sm:px-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-primary">Activity logs</h1>
        <p className="text-sm text-slate">
          Append-only audit records. Filters run in the database. Times and date filters use Philippine
          time (PHT).
        </p>
      </div>
      <form className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6" method="get">
        <Input defaultValue={param(params, "actor")} name="actor" placeholder="User ID" />
        <Input defaultValue={param(params, "action")} name="action" placeholder="Action" />
        <Input defaultValue={param(params, "resource")} name="resource" placeholder="Resource type" />
        <Input defaultValue={param(params, "resourceId")} name="resourceId" placeholder="Resource ID" />
        <Input defaultValue={param(params, "from")} name="from" type="date" />
        <Input defaultValue={param(params, "to")} name="to" type="date" />
        <Button className="sm:col-span-2 lg:col-span-1" size="sm" type="submit">
          Filter
        </Button>
      </form>
      <div className="overflow-x-auto rounded-xl border border-primary/10 bg-white">
        <table className="w-full min-w-[48rem] text-left text-sm">
          <thead className="border-b border-primary/10 text-xs uppercase tracking-wide text-outline">
            <tr>
              <th className="px-3 py-2 font-semibold">Time</th>
              <th className="px-3 py-2 font-semibold">Action</th>
              <th className="px-3 py-2 font-semibold">Actor</th>
              <th className="px-3 py-2 font-semibold">Resource</th>
              <th className="px-3 py-2 font-semibold">Request</th>
            </tr>
          </thead>
          <tbody>
            {result.rows.length === 0 ? (
              <tr>
                <td className="px-3 py-6 text-outline" colSpan={5}>
                  No audit records match these filters.
                </td>
              </tr>
            ) : (
              result.rows.map((row) => (
                <tr className="border-t border-primary/6" key={row.id}>
                  <td className="px-3 py-2 whitespace-nowrap text-slate">{formatTimestamp(row.createdAt)}</td>
                  <td className="px-3 py-2 font-medium text-primary">
                    <Link className="hover:text-sky" href={`/admin/monitoring/activity/${row.id}`}>
                      {row.action}
                    </Link>
                  </td>
                  <td className="px-3 py-2 font-mono text-xs text-slate">{row.actorId ?? "—"}</td>
                  <td className="px-3 py-2 text-slate">
                    {row.resourceType}
                    {row.resourceId ? ` · ${row.resourceId}` : ""}
                  </td>
                  <td className="px-3 py-2 font-mono text-xs text-outline">{row.requestId ?? "—"}</td>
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
        pathname="/admin/monitoring/activity"
        total={result.total}
      />
    </div>
  );
}
