import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { AdminPageFallback } from "@/components/admin/admin-shell";
import { formatTimestamp, toneClass } from "@/components/admin/format";
import { Pagination } from "@/components/admin/pagination";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { listAppLogs } from "@/lib/data/logs";
import { dateRange, levelParam, pageNumber, param, type SearchParams } from "@/lib/logging/query";

export const metadata: Metadata = { title: "Error monitoring - SiteDecide" };

export default function ErrorMonitoringPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  return (
    <Suspense fallback={<AdminPageFallback />}>
      <ErrorMonitoringContent searchParams={searchParams} />
    </Suspense>
  );
}

async function ErrorMonitoringContent({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const range = dateRange(params);
  const result = await listAppLogs({
    level: levelParam(param(params, "level")),
    service: param(params, "service") || undefined,
    from: range.from,
    to: range.to,
    page: pageNumber(params),
  });

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-8 sm:px-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-primary">Error monitoring</h1>
        <p className="text-sm text-slate">
          Warn, error, and fatal records. Stack traces stay on the detail page. Times and date filters
          use Philippine time (PHT).
        </p>
      </div>
      <form className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5" method="get">
        <select
          className="h-11 rounded-lg border border-slate/20 bg-white px-3 text-sm text-primary"
          defaultValue={param(params, "level")}
          name="level"
        >
          <option value="">All severities</option>
          {["warn", "error", "fatal"].map((level) => (
            <option key={level} value={level}>
              {level}
            </option>
          ))}
        </select>
        <Input defaultValue={param(params, "service")} name="service" placeholder="Service" />
        <Input defaultValue={param(params, "from")} name="from" type="date" />
        <Input defaultValue={param(params, "to")} name="to" type="date" />
        <Button size="sm" type="submit">
          Filter
        </Button>
      </form>
      <div className="overflow-x-auto rounded-xl border border-primary/10 bg-white">
        <table className="w-full min-w-[48rem] text-left text-sm">
          <thead className="border-b border-primary/10 text-xs uppercase tracking-wide text-outline">
            <tr>
              <th className="px-3 py-2 font-semibold">Time</th>
              <th className="px-3 py-2 font-semibold">Level</th>
              <th className="px-3 py-2 font-semibold">Service</th>
              <th className="px-3 py-2 font-semibold">Message</th>
            </tr>
          </thead>
          <tbody>
            {result.rows.length === 0 ? (
              <tr>
                <td className="px-3 py-6 text-outline" colSpan={4}>
                  No application logs match these filters.
                </td>
              </tr>
            ) : (
              result.rows.map((row) => (
                <tr className="border-t border-primary/6" key={row.id}>
                  <td className="px-3 py-2 whitespace-nowrap text-slate">{formatTimestamp(row.createdAt)}</td>
                  <td className={`px-3 py-2 uppercase ${toneClass(row.level)}`}>{row.level}</td>
                  <td className="px-3 py-2 text-primary">{row.service}</td>
                  <td className="px-3 py-2">
                    <Link className="text-slate hover:text-sky" href={`/admin/monitoring/errors/${row.id}`}>
                      {row.message}
                    </Link>
                  </td>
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
        pathname="/admin/monitoring/errors"
        total={result.total}
      />
    </div>
  );
}
