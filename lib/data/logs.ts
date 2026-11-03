import "server-only";

import type { Prisma } from "@/lib/generated/prisma/client";
import type { AppLogLevel, SecuritySeverity } from "@/lib/generated/prisma/enums";
import { prisma } from "@/lib/prisma";
import { AUTH_FAILURE_CLASSIFICATIONS } from "@/lib/logging/catalog";
import type { AppRow, AuditRow, SecurityRow } from "@/lib/logging/emit";
import { purgeExpiredLogs } from "@/lib/logging/purge";

const PAGE_SIZE_MAX = 50;
const PAGE_SIZE_DEFAULT = 25;

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: string) {
  return UUID_RE.test(value);
}

export function pageWindow(page?: number, pageSize?: number) {
  const size = Math.min(PAGE_SIZE_MAX, Math.max(1, pageSize ?? PAGE_SIZE_DEFAULT));
  const current = Math.max(1, Math.floor(page ?? 1));
  return { page: current, pageSize: size, skip: (current - 1) * size, take: size };
}

function jsonValue(value: AuditRow["metadata"]): Prisma.InputJsonValue {
  return value as Prisma.InputJsonValue;
}

export async function insertAuditLog(row: AuditRow) {
  await prisma.auditLog.create({
    data: {
      actorId: row.actorId,
      action: row.action,
      resourceType: row.resourceType,
      resourceId: row.resourceId,
      requestId: row.requestId,
      ipAddress: row.ipAddress,
      userAgent: row.userAgent,
      metadata: jsonValue(row.metadata),
    },
  });
}

export async function insertSecurityEvent(row: SecurityRow) {
  await prisma.securityEvent.create({
    data: {
      actorId: row.actorId,
      severity: row.severity,
      classification: row.classification,
      requestId: row.requestId,
      ipAddress: row.ipAddress,
      userAgent: row.userAgent,
      metadata: jsonValue(row.metadata),
    },
  });
}

export async function insertAppLog(row: AppRow) {
  await prisma.appLog.create({
    data: {
      actorId: row.actorId,
      level: row.level,
      service: row.service,
      environment: row.environment,
      errorName: row.errorName,
      errorCode: row.errorCode,
      message: row.message,
      stack: row.stack,
      requestId: row.requestId,
      metadata: jsonValue(row.metadata),
    },
  });
}

export async function countRecentAuthFailures(input: {
  since: Date;
  email: string | null;
  ipAddress: string | null;
}) {
  const or: Prisma.SecurityEventWhereInput[] = [];
  if (input.ipAddress) or.push({ ipAddress: input.ipAddress });
  if (input.email) {
    or.push({ metadata: { path: ["email"], equals: input.email } });
  }
  if (or.length === 0) return 0;
  return prisma.securityEvent.count({
    where: {
      createdAt: { gte: input.since },
      classification: { in: [...AUTH_FAILURE_CLASSIFICATIONS] },
      OR: or,
    },
  });
}

export type AuditFilters = {
  actorId?: string;
  action?: string;
  resourceType?: string;
  resourceId?: string;
  from?: Date;
  to?: Date;
  page?: number;
  pageSize?: number;
};

const auditSelect = {
  id: true,
  createdAt: true,
  actorId: true,
  action: true,
  resourceType: true,
  resourceId: true,
  requestId: true,
  ipAddress: true,
  userAgent: true,
  metadata: true,
} as const;

export async function listAuditLogs(filters: AuditFilters) {
  const window = pageWindow(filters.page, filters.pageSize);
  if (filters.actorId && !isUuid(filters.actorId)) {
    return { rows: [], ...window, total: 0 };
  }
  const where: Prisma.AuditLogWhereInput = {
    ...(filters.actorId ? { actorId: filters.actorId } : {}),
    ...(filters.action ? { action: filters.action } : {}),
    ...(filters.resourceType ? { resourceType: filters.resourceType } : {}),
    ...(filters.resourceId ? { resourceId: filters.resourceId } : {}),
    ...(filters.from || filters.to
      ? { createdAt: { gte: filters.from, lt: filters.to } }
      : {}),
  };
  const [total, rows] = await Promise.all([
    prisma.auditLog.count({ where }),
    prisma.auditLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: window.skip,
      take: window.take,
      select: auditSelect,
    }),
  ]);
  return { rows, total, page: window.page, pageSize: window.pageSize };
}

export type AuditLogRow = Awaited<ReturnType<typeof listAuditLogs>>["rows"][number];

export async function findAuditLogById(id: string) {
  if (!isUuid(id)) return null;
  return prisma.auditLog.findUnique({ where: { id }, select: auditSelect });
}

export type SecurityFilters = {
  actorId?: string;
  severity?: SecuritySeverity;
  classification?: string;
  from?: Date;
  to?: Date;
  page?: number;
  pageSize?: number;
};

const securitySelect = {
  id: true,
  createdAt: true,
  actorId: true,
  severity: true,
  classification: true,
  requestId: true,
  ipAddress: true,
  userAgent: true,
  metadata: true,
} as const;

export async function listSecurityEvents(filters: SecurityFilters) {
  const window = pageWindow(filters.page, filters.pageSize);
  if (filters.actorId && !isUuid(filters.actorId)) {
    return { rows: [], ...window, total: 0 };
  }
  const where: Prisma.SecurityEventWhereInput = {
    ...(filters.actorId ? { actorId: filters.actorId } : {}),
    ...(filters.severity ? { severity: filters.severity } : {}),
    ...(filters.classification ? { classification: filters.classification } : {}),
    ...(filters.from || filters.to
      ? { createdAt: { gte: filters.from, lt: filters.to } }
      : {}),
  };
  const [total, rows] = await Promise.all([
    prisma.securityEvent.count({ where }),
    prisma.securityEvent.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: window.skip,
      take: window.take,
      select: securitySelect,
    }),
  ]);
  return { rows, total, page: window.page, pageSize: window.pageSize };
}

export type SecurityEventRow = Awaited<ReturnType<typeof listSecurityEvents>>["rows"][number];

export async function findSecurityEventById(id: string) {
  if (!isUuid(id)) return null;
  return prisma.securityEvent.findUnique({ where: { id }, select: securitySelect });
}

export type AppLogFilters = {
  actorId?: string;
  level?: AppLogLevel;
  service?: string;
  from?: Date;
  to?: Date;
  page?: number;
  pageSize?: number;
};

const appLogListSelect = {
  id: true,
  createdAt: true,
  actorId: true,
  level: true,
  service: true,
  environment: true,
  errorName: true,
  errorCode: true,
  message: true,
  requestId: true,
} as const;

export async function listAppLogs(filters: AppLogFilters) {
  const window = pageWindow(filters.page, filters.pageSize);
  if (filters.actorId && !isUuid(filters.actorId)) {
    return { rows: [], ...window, total: 0 };
  }
  const where: Prisma.AppLogWhereInput = {
    ...(filters.actorId ? { actorId: filters.actorId } : {}),
    ...(filters.level ? { level: filters.level } : {}),
    ...(filters.service ? { service: filters.service } : {}),
    ...(filters.from || filters.to
      ? { createdAt: { gte: filters.from, lt: filters.to } }
      : {}),
  };
  const [total, rows] = await Promise.all([
    prisma.appLog.count({ where }),
    prisma.appLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: window.skip,
      take: window.take,
      select: appLogListSelect,
    }),
  ]);
  return { rows, total, page: window.page, pageSize: window.pageSize };
}

export type AppLogRow = Awaited<ReturnType<typeof listAppLogs>>["rows"][number];

export async function findAppLogById(id: string) {
  if (!isUuid(id)) return null;
  return prisma.appLog.findUnique({
    where: { id },
    select: {
      ...appLogListSelect,
      stack: true,
      metadata: true,
    },
  });
}

export async function monitoringOverview(since: Date) {
  const createdAt = { gte: since };
  const [
    auditEvents,
    securityEvents,
    authFailures,
    applicationErrors,
    criticalIncidents,
    recentAudit,
    recentSecurity,
    recentErrors,
  ] = await Promise.all([
    prisma.auditLog.count({ where: { createdAt } }),
    prisma.securityEvent.count({ where: { createdAt } }),
    prisma.securityEvent.count({
      where: {
        createdAt,
        classification: { in: ["auth.failure", "auth.failure.repeated"] },
      },
    }),
    prisma.appLog.count({
      where: { createdAt, level: { in: ["warn", "error", "fatal"] } },
    }),
    prisma.securityEvent.count({ where: { createdAt, severity: "critical" } }),
    prisma.auditLog.findMany({
      where: { createdAt },
      orderBy: { createdAt: "desc" },
      take: 8,
      select: { id: true, createdAt: true, action: true, actorId: true, resourceType: true },
    }),
    prisma.securityEvent.findMany({
      where: { createdAt },
      orderBy: { createdAt: "desc" },
      take: 8,
      select: { id: true, createdAt: true, severity: true, classification: true, actorId: true },
    }),
    prisma.appLog.findMany({
      where: { createdAt, level: { in: ["warn", "error", "fatal"] } },
      orderBy: { createdAt: "desc" },
      take: 8,
      select: { id: true, createdAt: true, level: true, service: true, message: true },
    }),
  ]);

  return {
    auditEvents,
    securityEvents,
    authFailures,
    applicationErrors,
    criticalIncidents,
    recentAudit,
    recentSecurity,
    recentErrors,
  };
}

export async function purgeExpiredApplicationLogs(now = new Date()) {
  return purgeExpiredLogs(prisma, now);
}
