import "server-only";

import { connection } from "next/server";
import { redirect } from "next/navigation";
import { cache } from "react";

import { isAdministrator } from "@/lib/auth/is-admin";
import { findProfileIsAdmin } from "@/lib/data/user";
import { recordSecurity } from "@/lib/logging/record";
import { createClient } from "@/lib/supabase/server";

export type SessionUser = {
  id: string;
  email: string | null;
  name: string | null;
  avatarUrl: string | null;
};

/** Verified Supabase session for the current request, or null. */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  // Supabase auth checks session expiry with Date.now(); must not run during prerender.
  await connection();
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (error || !claims?.sub) {
    return null;
  }

  // user_metadata is user-editable: display only, never for authorization.
  const metadata = (claims.user_metadata ?? {}) as Record<string, unknown>;
  const pick = (key: string) =>
    typeof metadata[key] === "string" ? (metadata[key] as string) : null;

  return {
    id: claims.sub,
    email: typeof claims.email === "string" ? claims.email : null,
    name: pick("full_name") ?? pick("name"),
    avatarUrl: pick("avatar_url") ?? pick("picture"),
  };
});

export async function requireUser(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) {
    redirect("/login");
  }
  return user;
}

/** Loads `profiles.is_admin` from the database. A missing or false flag is denied. */
export async function requireAdmin(): Promise<SessionUser> {
  const user = await requireUser();
  if (!isAdministrator(await findProfileIsAdmin(user.id))) {
    await recordSecurity({
      classification: "authz.forbidden",
      actorId: user.id,
      metadata: { resource: "admin" },
    });
    redirect("/dashboard");
  }
  return user;
}
