import type { PrismaClient } from "@/lib/generated/prisma/client";

import { PURGE_BATCH_SIZE, PURGE_MAX_BATCHES, RETENTION_MS } from "@/lib/logging/retention";

async function deleteBatch(
  tx: Pick<PrismaClient, "$executeRaw">,
  table: "audit_logs" | "security_events" | "app_logs",
  cutoff: Date,
) {
  if (table === "audit_logs") {
    return tx.$executeRaw`
      delete from public.audit_logs
      where id in (
        select id from public.audit_logs
        where created_at < ${cutoff}
        limit ${PURGE_BATCH_SIZE}
      )
    `;
  }
  if (table === "security_events") {
    return tx.$executeRaw`
      delete from public.security_events
      where id in (
        select id from public.security_events
        where created_at < ${cutoff}
        limit ${PURGE_BATCH_SIZE}
      )
    `;
  }
  return tx.$executeRaw`
    delete from public.app_logs
    where id in (
      select id from public.app_logs
      where created_at < ${cutoff}
      limit ${PURGE_BATCH_SIZE}
    )
  `;
}

/** Deletes expired rows. The caller must be a trusted server path, never a normal user. */
export async function purgeExpiredLogs(db: PrismaClient, now = new Date()) {
  const totals = { audit: 0, security: 0, app: 0 };
  const cutoffs = {
    audit: new Date(now.getTime() - RETENTION_MS.audit),
    security: new Date(now.getTime() - RETENTION_MS.security),
    app: new Date(now.getTime() - RETENTION_MS.app),
  };

  for (let batch = 0; batch < PURGE_MAX_BATCHES; batch += 1) {
    const deleted = await db.$transaction(async (tx) => {
      await tx.$executeRaw`select set_config('app.allow_log_purge', 'on', true)`;
      const audit = await deleteBatch(tx, "audit_logs", cutoffs.audit);
      const security = await deleteBatch(tx, "security_events", cutoffs.security);
      const app = await deleteBatch(tx, "app_logs", cutoffs.app);
      return { audit, security, app };
    });
    totals.audit += deleted.audit;
    totals.security += deleted.security;
    totals.app += deleted.app;
    if (deleted.audit + deleted.security + deleted.app === 0) break;
  }

  return totals;
}
