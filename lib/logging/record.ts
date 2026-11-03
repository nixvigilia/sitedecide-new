import "server-only";

import { after } from "next/server";

import type { AppLogLevel } from "@/lib/generated/prisma/enums";
import {
  countRecentAuthFailures,
  insertAppLog,
  insertAuditLog,
  insertSecurityEvent,
} from "@/lib/data/logs";
import {
  AUTH_FAILURE_THRESHOLD,
  AUTH_FAILURE_WINDOW_MS,
  authFailureFromCount,
  type AuditAction,
  type SecurityClassification,
  securitySeverity,
} from "@/lib/logging/catalog";
import { readRequestContext } from "@/lib/logging/context";
import { deliverApp, deliverAudit, deliverSecurity, type LogSinks, type RequestMeta } from "@/lib/logging/emit";

function writeStdout(line: string) {
  try {
    const parsed = JSON.parse(line) as { kind?: string; level?: string; severity?: string };
    if (
      parsed.kind === "log_persist_failed" ||
      parsed.level === "error" ||
      parsed.level === "fatal" ||
      parsed.severity === "high" ||
      parsed.severity === "critical"
    ) {
      console.error(line);
      return;
    }
    if (parsed.level === "warn" || parsed.severity === "medium") {
      console.warn(line);
      return;
    }
    console.info(line);
  } catch {
    console.error("log persist failed");
  }
}

function schedule(write: () => Promise<void>) {
  try {
    after(() => {
      void write();
    });
  } catch {
    void write();
  }
}

const sinks: LogSinks = {
  persistAudit: insertAuditLog,
  persistSecurity: insertSecurityEvent,
  persistApp: insertAppLog,
  writeStdout,
  schedule,
};

function runtimeEnvironment() {
  return process.env.VERCEL_ENV ?? process.env.NODE_ENV ?? "development";
}

function emailFromMetadata(metadata: unknown): string | null {
  if (!metadata || typeof metadata !== "object" || !("email" in metadata)) return null;
  const email = (metadata as { email?: unknown }).email;
  if (typeof email !== "string") return null;
  const trimmed = email.trim().toLowerCase();
  if (!trimmed || trimmed.length > 320) return null;
  return trimmed;
}

export async function recordAudit(input: {
  action: AuditAction;
  actorId?: string | null;
  resourceType: string;
  resourceId?: string | null;
  metadata?: unknown;
  request?: Partial<RequestMeta>;
}) {
  try {
    const meta = { ...(await readRequestContext(input.actorId)), ...input.request };
    await deliverAudit(input, meta, sinks);
  } catch {
    console.error("log persist failed");
  }
}

export async function recordSecurity(input: {
  classification: SecurityClassification;
  actorId?: string | null;
  metadata?: unknown;
  request?: Partial<RequestMeta>;
}) {
  try {
    const meta = { ...(await readRequestContext(input.actorId)), ...input.request };
    let classification = input.classification;
    let severity = securitySeverity(classification);
    if (classification === "auth.failure" || classification === "auth.oauth.invalid_code") {
      try {
        const prior = await countRecentAuthFailures({
          since: new Date(Date.now() - AUTH_FAILURE_WINDOW_MS),
          email: emailFromMetadata(input.metadata),
          ipAddress: meta.ipAddress,
        });
        if (prior + 1 >= AUTH_FAILURE_THRESHOLD) {
          classification = "auth.failure.repeated";
          severity = "medium";
        } else if (classification === "auth.failure") {
          const resolved = authFailureFromCount(prior);
          classification = resolved.classification;
          severity = resolved.severity;
        }
      } catch {
        severity = securitySeverity(input.classification);
      }
    }
    await deliverSecurity(
      { classification, severity, actorId: input.actorId, metadata: input.metadata },
      meta,
      sinks,
    );
  } catch {
    console.error("log persist failed");
  }
}

export async function recordApp(input: {
  level: AppLogLevel;
  service: string;
  error?: unknown;
  message?: string;
  metadata?: unknown;
  actorId?: string | null;
  request?: Partial<RequestMeta>;
}) {
  try {
    const meta = { ...(await readRequestContext(input.actorId)), ...input.request };
    await deliverApp(
      { ...input, environment: runtimeEnvironment() },
      meta,
      sinks,
    );
  } catch {
    console.error("log persist failed");
  }
}
