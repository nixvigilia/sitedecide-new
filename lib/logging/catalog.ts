import type { SecuritySeverity } from "@/lib/generated/prisma/enums";

/** Closed set of audit actions. `data.export` is reserved until an export feature exists. */
export const AUDIT_ACTIONS = [
  "auth.sign_in",
  "auth.sign_up",
  "auth.sign_out",
  "auth.password_reset",
  "auth.oauth.google",
  "chat.created",
  "chat.deleted",
  "chat.map_session.update",
  "chat.vote",
  "chat.message.completed",
  "analysis.created",
  "analysis.updated",
  "analysis.deleted",
  "account.preference.update",
  "admin.role.grant",
  "admin.role.revoke",
  "admin.logs.purge",
  "data.export",
] as const;

export type AuditAction = (typeof AUDIT_ACTIONS)[number];

/**
 * Default severity for each security classification.
 * `session.anomaly` is reserved: there is no session history to compare yet.
 */
export const SECURITY_CLASSIFICATIONS = {
  "auth.failure": "low",
  "auth.failure.repeated": "medium",
  "auth.oauth.failure": "low",
  "auth.oauth.invalid_code": "low",
  "authz.forbidden": "medium",
  "authz.cross_user": "high",
  "authz.privilege_escalation": "critical",
  "rate_limit.exceeded": "medium",
  "input.invalid": "low",
  "session.anomaly": "high",
} as const satisfies Record<string, SecuritySeverity>;

export type SecurityClassification = keyof typeof SECURITY_CLASSIFICATIONS;

export const AUTH_FAILURE_WINDOW_MS = 15 * 60 * 1000;
export const AUTH_FAILURE_THRESHOLD = 5;

export const AUTH_FAILURE_CLASSIFICATIONS = [
  "auth.failure",
  "auth.failure.repeated",
  "auth.oauth.invalid_code",
] as const satisfies readonly SecurityClassification[];

export function securitySeverity(classification: SecurityClassification): SecuritySeverity {
  return SECURITY_CLASSIFICATIONS[classification];
}

/** Promote a single auth failure once four earlier failures exist in the window. */
export function authFailureFromCount(priorCount: number): {
  classification: "auth.failure" | "auth.failure.repeated";
  severity: SecuritySeverity;
} {
  if (priorCount + 1 >= AUTH_FAILURE_THRESHOLD) {
    return { classification: "auth.failure.repeated", severity: "medium" };
  }
  return { classification: "auth.failure", severity: "low" };
}

export const PERSISTED_APP_LEVELS = ["warn", "error", "fatal"] as const;

export function persistsAppLevel(level: string): boolean {
  return (PERSISTED_APP_LEVELS as readonly string[]).includes(level);
}
