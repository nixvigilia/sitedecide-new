import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { formatTimestamp, MetadataBlock, toneClass } from "@/components/admin/format";
import { AdminPageFallback } from "@/components/admin/admin-shell";
import { findAppLogById } from "@/lib/data/logs";

export const metadata: Metadata = { title: "Error detail - SiteDecide" };

export default function ErrorDetailPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<AdminPageFallback />}>
      <ErrorDetail params={params} />
    </Suspense>
  );
}

async function ErrorDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const entry = await findAppLogById(id);
  if (!entry) notFound();

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8 sm:px-6">
      <Link className="text-sm text-slate hover:text-primary" href="/admin/monitoring/errors">
        Back to errors
      </Link>
      <div>
        <p className={`text-xs uppercase tracking-wide ${toneClass(entry.level)}`}>{entry.level}</p>
        <h1 className="text-xl font-bold text-primary">{entry.service}</h1>
        <p className="text-sm text-slate">{entry.message}</p>
        <p className="text-sm text-outline">{formatTimestamp(entry.createdAt)}</p>
      </div>
      <dl className="grid gap-3 text-sm sm:grid-cols-2">
        <Field label="Error name" value={entry.errorName} />
        <Field label="Error code" value={entry.errorCode} />
        <Field label="Environment" value={entry.environment} />
        <Field label="Request ID" value={entry.requestId} />
        <Field label="Actor" value={entry.actorId} />
      </dl>
      <section>
        <h2 className="mb-2 text-sm font-bold text-primary">Metadata</h2>
        <MetadataBlock value={entry.metadata} />
      </section>
      <section>
        <h2 className="mb-2 text-sm font-bold text-primary">Stack trace</h2>
        {entry.stack ? (
          <pre className="overflow-x-auto rounded-lg bg-inverse-surface p-3 text-xs leading-5 text-inverse-on-surface">
            {entry.stack}
          </pre>
        ) : (
          <p className="text-sm text-outline">No stack trace was stored.</p>
        )}
      </section>
    </div>
  );
}

function Field({ label, value }: { label: string; value: string | null }) {
  return (
    <div>
      <dt className="text-xs font-semibold uppercase tracking-wide text-outline">{label}</dt>
      <dd className="mt-1 break-all font-mono text-xs text-primary">{value ?? "—"}</dd>
    </div>
  );
}
