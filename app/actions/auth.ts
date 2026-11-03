"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";

import { resolvePostAuthRedirect } from "@/lib/auth/post-login-redirect";
import { upsertProfile } from "@/lib/data/user";
import { recordAudit, recordSecurity } from "@/lib/logging/record";
import { safeNextPath } from "@/lib/safe-redirect";
import { getSessionUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export type AuthFormState =
  | { status: "idle" }
  | { status: "error"; message: string }
  | { status: "success"; message: string };

const credentialsSchema = z.object({
  email: z.email("Enter a valid email address.").trim().toLowerCase(),
  password: z.string().min(8, "Password must be at least 8 characters."),
});

async function getOrigin() {
  const headerList = await headers();
  const origin = headerList.get("origin");
  if (origin) return origin;
  const host = headerList.get("x-forwarded-host") ?? headerList.get("host");
  const protocol = headerList.get("x-forwarded-proto") ?? "https";
  return host
    ? `${protocol}://${host}`
    : (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000");
}

function parseCredentials(formData: FormData) {
  return credentialsSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
}

export async function signInWithPassword(
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const parsed = parseCredentials(formData);
  if (!parsed.success) {
    return { status: "error", message: parsed.error.issues[0].message };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error || !data.user) {
    await recordSecurity({
      classification: "auth.failure",
      metadata: { email: parsed.data.email, method: "password" },
    });
    return { status: "error", message: "Incorrect email or password." };
  }

  await upsertProfile({
    id: data.user.id,
    email: data.user.email ?? null,
    fullName: null,
    avatarUrl: null,
  });
  await recordAudit({
    action: "auth.sign_in",
    actorId: data.user.id,
    resourceType: "profile",
    resourceId: data.user.id,
    metadata: { method: "password" },
  });

  redirect(await resolvePostAuthRedirect(data.user.id, formData.get("next")));
}

export async function signUpWithPassword(
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const parsed = parseCredentials(formData);
  if (!parsed.success) {
    return { status: "error", message: parsed.error.issues[0].message };
  }

  const fullName = String(formData.get("fullName") ?? "").trim() || null;
  const next = safeNextPath(formData.get("next"));
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    ...parsed.data,
    options: {
      data: fullName ? { full_name: fullName } : undefined,
      emailRedirectTo: `${await getOrigin()}/auth/callback?next=${encodeURIComponent(next)}`,
    },
  });

  if (error) {
    await recordSecurity({
      classification: "auth.failure",
      metadata: { email: parsed.data.email, method: "signup" },
    });
    return { status: "error", message: error.message };
  }

  if (data.session && data.user) {
    await upsertProfile({
      id: data.user.id,
      email: data.user.email ?? null,
      fullName,
      avatarUrl: null,
    });
    await recordAudit({
      action: "auth.sign_up",
      actorId: data.user.id,
      resourceType: "profile",
      resourceId: data.user.id,
      metadata: { method: "password" },
    });
    redirect(await resolvePostAuthRedirect(data.user.id, formData.get("next")));
  }

  return {
    status: "success",
    message: "Check your inbox to confirm your email, then sign in.",
  };
}

export async function signInWithGoogle(formData: FormData) {
  const next = safeNextPath(formData.get("next"));
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: `${await getOrigin()}/auth/callback?next=${encodeURIComponent(next)}`,
    },
  });

  if (error || !data.url) {
    await recordSecurity({
      classification: "auth.oauth.failure",
      metadata: { provider: "google" },
    });
    redirect("/login?error=oauth");
  }
  redirect(data.url);
}

export async function signOut() {
  const user = await getSessionUser();
  if (user) {
    await recordAudit({
      action: "auth.sign_out",
      actorId: user.id,
      resourceType: "profile",
      resourceId: user.id,
    });
  }
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}
