import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { formatTimestamp, MetadataBlock, toneClass } from "@/components/admin/format";
import { AdminPageFallback } from "@/components/admin/admin-shell";
import { findSecurityEventById } from "@/lib/data/logs";

export const metadata: Metadata = { title: "Security event - SiteDecide" };

export default function SecurityEventPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<AdminPageFallback />}>
      <SecurityEventDetail params={params} />
    </Suspense>
  );
}

async function SecurityEventDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const event = await findSecurityEventById(id);
  if (!event) notFound();

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8 sm:px-6">
      <Link className="text-sm text-slate hover:text-primary" href="/admin/monitoring/security">
        Back to security
      </Link>
      <div>
        <p className={`text-xs uppercase tracking-wide ${toneClass(event.severity)}`}>{event.severity}</p>
        <h1 className="text-xl font-bold text-primary">{event.classification}</h1>
        <p className="text-sm text-outline">{formatTimestamp(event.createdAt)}</p>
      </div>
      <dl className="grid gap-3 text-sm sm:grid-cols-2">
        <Detail label="Actor" value={event.actorId} />
        <Detail label="Request ID" value={event.requestId} />
        <Detail label="IP address" value={event.ipAddress} />
        <Detail label="User agent" value={event.userAgent} />
      </dl>
      <section>
        <h2 className="mb-2 text-sm font-bold text-primary">Metadata</h2>
        <MetadataBlock value={event.metadata} />
      </section>
    </div>
  );
}

function Detail({ label, value }: { label: string; value: string | null }) {
  return (
    <div>
      <dt className="text-xs font-semibold uppercase tracking-wide text-outline">{label}</dt>
      <dd className="mt-1 break-all font-mono text-xs text-primary">{value ?? "—"}</dd>
    </div>
  );
}
