import type { AppLogLevel, SecuritySeverity } from "@/lib/generated/prisma/enums";

import type { AuditAction, SecurityClassification } from "@/lib/logging/catalog";
import { persistsAppLevel, securitySeverity } from "@/lib/logging/catalog";
import { describeError } from "@/lib/logging/describe-error";
import { redact, redactString, type JsonValue } from "@/lib/logging/redact";
import { formatLogInstant } from "@/lib/time";

export type RequestMeta = {
  requestId: string | null;
  ipAddress: string | null;
  userAgent: string | null;
  actorId: string | null;
};

export type AuditRow = {
  actorId: string | null;
  action: string;
  resourceType: string;
  resourceId: string | null;
  requestId: string | null;
  ipAddress: string | null;
  userAgent: string | null;
  metadata: JsonValue;
};

export type SecurityRow = {
  actorId: string | null;
  severity: SecuritySeverity;
  classification: string;
  requestId: string | null;
  ipAddress: string | null;
  userAgent: string | null;
  metadata: JsonValue;
};

export type AppRow = {
  actorId: string | null;
  level: AppLogLevel;
  service: string;
  environment: string;
  errorName: string | null;
  errorCode: string | null;
  message: string;
  stack: string | null;
  requestId: string | null;
  metadata: JsonValue;
};

export type LogSinks = {
  persistAudit: (row: AuditRow) => Promise<void>;
  persistSecurity: (row: SecurityRow) => Promise<void>;
  persistApp: (row: AppRow) => Promise<void>;
  writeStdout: (line: string) => void;
  schedule: (write: () => Promise<void>) => void;
};

function clip(value: string | null | undefined, max: number): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return trimmed.length > max ? trimmed.slice(0, max) : trimmed;
}

function metadataOf(value: unknown): JsonValue {
  const redacted = redact(value ?? {});
  if (redacted && typeof redacted === "object" && !Array.isArray(redacted)) return redacted;
  return {};
}

function requestFields(meta: RequestMeta) {
  return {
    requestId: clip(meta.requestId, 64),
    ipAddress: clip(meta.ipAddress, 64),
    userAgent: clip(meta.userAgent, 512),
  };
}

function envelope(kind: string, row: object) {
  return JSON.stringify({ kind, time: formatLogInstant(), ...row });
}

async function safeSchedule(sinks: LogSinks, kind: string, write: () => Promise<void>) {
  const run = async () => {
    try {
      await write();
    } catch {
      sinks.writeStdout(
        JSON.stringify({ kind: "log_persist_failed", log: kind, time: formatLogInstant() }),
      );
    }
  };
  try {
    sinks.schedule(run);
  } catch {
    await run();
  }
}

export async function deliverAudit(
  input: {
    action: AuditAction;
    actorId?: string | null;
    resourceType: string;
    resourceId?: string | null;
    metadata?: unknown;
  },
  meta: RequestMeta,
  sinks: LogSinks,
): Promise<void> {
  const row: AuditRow = {
    actorId: input.actorId ?? meta.actorId,
    action: clip(input.action, 64) ?? "unknown",
    resourceType: clip(input.resourceType, 64) ?? "unknown",
    resourceId: clip(input.resourceId, 128),
    ...requestFields(meta),
    metadata: metadataOf(input.metadata),
  };
  sinks.writeStdout(envelope("audit", row));
  await safeSchedule(sinks, "audit", () => sinks.persistAudit(row));
}

export async function deliverSecurity(
  input: {
    classification: SecurityClassification;
    severity?: SecuritySeverity;
    actorId?: string | null;
    metadata?: unknown;
  },
  meta: RequestMeta,
  sinks: LogSinks,
): Promise<void> {
  const row: SecurityRow = {
    actorId: input.actorId ?? meta.actorId,
    severity: input.severity ?? securitySeverity(input.classification),
    classification: clip(input.classification, 64) ?? "unknown",
    ...requestFields(meta),
    metadata: metadataOf(input.metadata),
  };
  sinks.writeStdout(envelope("security", row));
  await safeSchedule(sinks, "security", () => sinks.persistSecurity(row));
}

export async function deliverApp(
  input: {
    level: AppLogLevel;
    service: string;
    environment: string;
    error?: unknown;
    message?: string;
    metadata?: unknown;
    actorId?: string | null;
  },
  meta: RequestMeta,
  sinks: LogSinks,
): Promise<void> {
  const described = input.error === undefined ? null : describeError(input.error);
  const row: AppRow = {
    actorId: input.actorId ?? meta.actorId,
    level: input.level,
    service: clip(input.service, 64) ?? "app",
    environment: clip(input.environment, 32) ?? "unknown",
    errorName: described?.errorName ?? null,
    errorCode: described?.errorCode ?? null,
    message: described?.message ?? redactString(input.message ?? input.level, 2_000),
    stack: described?.stack ?? null,
    requestId: requestFields(meta).requestId,
    metadata: metadataOf(input.metadata),
  };
  sinks.writeStdout(envelope("app", row));
  if (!persistsAppLevel(input.level)) return;
  await safeSchedule(sinks, "app", () => sinks.persistApp(row));
}
