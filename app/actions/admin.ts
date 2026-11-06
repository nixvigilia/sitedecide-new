"use server";

import { redirect } from "next/navigation";
import { z } from "zod";

import { requireUser } from "@/lib/auth";
import { isAdministrator } from "@/lib/auth/is-admin";
import { purgeExpiredApplicationLogs } from "@/lib/data/logs";
import {
  findProfileByEmail,
  findProfileIsAdmin,
  LastAdminError,
  setProfileAdminFlag,
} from "@/lib/data/user";
import { recordApp, recordAudit, recordSecurity } from "@/lib/logging/record";

export type AdminAccessState = { error?: string; message?: string };

const emailSchema = z.email("Enter a valid email address.").trim().toLowerCase();

async function requireAdminActor() {
  const user = await requireUser();
  if (!isAdministrator(await findProfileIsAdmin(user.id))) {
    return { user, allowed: false as const };
  }
  return { user, allowed: true as const };
}

export async function setUserAdmin(
  _prev: AdminAccessState,
  formData: FormData,
): Promise<AdminAccessState> {
  const actor = await requireAdminActor();
  if (!actor.allowed) {
    await recordSecurity({
      classification: "authz.privilege_escalation",
      actorId: actor.user.id,
      metadata: { action: "admin.role.change" },
    });
    redirect("/dashboard");
  }

  const parsed = emailSchema.safeParse(formData.get("email"));
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Enter a valid email address." };
  }

  const grant = formData.get("intent") === "grant";
  const profile = await findProfileByEmail(parsed.data);
  if (!profile) return { error: "No account with that email." };

  try {
    const updated = await setProfileAdminFlag(profile.id, grant);
    await recordAudit({
      action: grant ? "admin.role.grant" : "admin.role.revoke",
      actorId: actor.user.id,
      resourceType: "profile",
      resourceId: profile.id,
      metadata: { email: updated.email },
    });
    const email = updated.email ?? "That account";
    return {
      message: grant
        ? `${email} is now an administrator.`
        : `${email} is no longer an administrator.`,
    };
  } catch (error) {
    if (error instanceof LastAdminError) return { error: error.message };
    await recordApp({
      level: "error",
      service: "admin",
      error,
      actorId: actor.user.id,
      metadata: { operation: "set_admin" },
    });
    return { error: "Could not update administrator access." };
  }
}

export async function purgeLogs() {
  const actor = await requireAdminActor();
  if (!actor.allowed) {
    await recordSecurity({
      classification: "authz.privilege_escalation",
      actorId: actor.user.id,
      metadata: { action: "admin.logs.purge" },
    });
    redirect("/dashboard");
  }

  await recordAudit({
    action: "admin.logs.purge",
    actorId: actor.user.id,
    resourceType: "log",
  });
  try {
    await purgeExpiredApplicationLogs();
  } catch (error) {
    await recordApp({
      level: "error",
      service: "admin",
      error,
      actorId: actor.user.id,
      metadata: { operation: "purge_logs" },
    });
    return { ok: false as const };
  }
  return { ok: true as const };
}
