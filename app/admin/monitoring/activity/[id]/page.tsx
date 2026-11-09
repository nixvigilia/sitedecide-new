import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { formatTimestamp, MetadataBlock } from "@/components/admin/format";
import { AdminPageFallback } from "@/components/admin/admin-shell";
import { findAuditLogById } from "@/lib/data/logs";

export const metadata: Metadata = { title: "Audit record - SiteDecide" };

export default function AuditRecordPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<AdminPageFallback />}>
      <AuditRecordDetail params={params} />
    </Suspense>
  );
}

async function AuditRecordDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const record = await findAuditLogById(id);
  if (!record) notFound();

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8 sm:px-6">
      <Link className="text-sm text-slate hover:text-primary" href="/admin/monitoring/activity">
        Back to activity
      </Link>
      <div>
        <h1 className="text-xl font-bold text-primary">{record.action}</h1>
        <p className="text-sm text-outline">{formatTimestamp(record.createdAt)}</p>
      </div>
      <dl className="grid gap-3 text-sm sm:grid-cols-2">
        <Field label="Actor" value={record.actorId} />
        <Field label="Resource" value={`${record.resourceType}${record.resourceId ? ` · ${record.resourceId}` : ""}`} />
        <Field label="Request ID" value={record.requestId} />
        <Field label="IP address" value={record.ipAddress} />
        <Field label="User agent" value={record.userAgent} />
      </dl>
      <section>
        <h2 className="mb-2 text-sm font-bold text-primary">Metadata</h2>
        <MetadataBlock value={record.metadata} />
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
