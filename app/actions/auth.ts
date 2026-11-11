"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { firstIssue, loginSchema, newPasswordSchema, signupSchema, emailSchema } from "@/lib/auth/credentials";
import { resolvePostAuthRedirect } from "@/lib/auth/post-login-redirect";
import { findAuthUserByEmail, upsertProfile } from "@/lib/data/user";
import { recordAudit, recordSecurity } from "@/lib/logging/record";
import { safeNextPath } from "@/lib/safe-redirect";
import { getSessionUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { verifyTurnstileToken } from "@/lib/security/turnstile";

export type AuthFormState =
  | { status: "idle" }
  | {
      status: "error";
      message: string;
      code?: "email_not_confirmed" | "account_exists";
      email?: string;
    }
  | { status: "success"; message: string; code?: "confirm_email" };

const RESET_SENT =
  "If an account exists for that email, we sent a link to reset the password.";
const CONFIRM_SENT = "If that account is waiting for confirmation, we sent another email.";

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

async function confirmRedirect(next: string) {
  const url = new URL("/auth/confirm", await getOrigin());
  url.searchParams.set("next", safeNextPath(next));
  return url.toString();
}

function isEmailNotConfirmed(error: { code?: string; message: string }) {
  return error.code === "email_not_confirmed" || /not confirmed/i.test(error.message);
}

function isRateLimited(error: { code?: string; status?: number }) {
  return (
    error.status === 429 ||
    error.code === "over_email_send_rate_limit" ||
    error.code === "over_request_rate_limit"
  );
}

function isSamePassword(error: { code?: string; message: string }) {
  return error.code === "same_password" || /different from the old password/i.test(error.message);
}

export async function signInWithPassword(
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) {
    return { status: "error", message: firstIssue(parsed.error) };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error || !data.user) {
    await recordSecurity({
      classification: "auth.failure",
      metadata: { email: parsed.data.email, method: "password" },
    });
    if (error && isEmailNotConfirmed(error)) {
      return {
        status: "error",
        code: "email_not_confirmed",
        email: parsed.data.email,
        message: "Confirm your email before signing in. Check your inbox for the confirmation link.",
      };
    }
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
  const parsed = signupSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
  });
  if (!parsed.success) {
    return { status: "error", message: firstIssue(parsed.error) };
  }

  const token = formData.get("turnstileToken");
  if (!(await verifyTurnstileToken(typeof token === "string" ? token : null, "signup"))) {
    return { status: "error", message: "Confirm you are not a robot, then try again." };
  }

  const fullName = String(formData.get("fullName") ?? "").trim() || null;
  const next = safeNextPath(formData.get("next"));

  const existing = await findAuthUserByEmail(parsed.data.email).catch(() => null);
  if (existing?.confirmed) {
    return {
      status: "error",
      code: "account_exists",
      email: parsed.data.email,
      message: "An account with this email already exists. Sign in instead.",
    };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: fullName ? { full_name: fullName } : undefined,
      emailRedirectTo: await confirmRedirect(next),
    },
  });

  if (error) {
    await recordSecurity({
      classification: "auth.failure",
      metadata: { email: parsed.data.email, method: "signup" },
    });
    if (isRateLimited(error)) {
      return { status: "error", message: "Too many emails were sent. Wait a few minutes and try again." };
    }
    return { status: "error", message: "Could not create that account. Try a different email." };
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

  const alreadyRegistered =
    data.user != null &&
    Array.isArray(data.user.identities) &&
    data.user.identities.length === 0;
  if (alreadyRegistered) {
    return {
      status: "error",
      code: "account_exists",
      email: parsed.data.email,
      message: "An account with this email already exists. Sign in instead.",
    };
  }

  return {
    status: "success",
    code: "confirm_email",
    message: "Check your inbox to confirm your email, then sign in.",
  };
}

export async function resendConfirmation(
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const parsed = emailSchema.safeParse(formData.get("email"));
  if (!parsed.success) {
    return { status: "error", message: firstIssue(parsed.error) };
  }

  const next = safeNextPath(formData.get("next"));
  const supabase = await createClient();
  const { error } = await supabase.auth.resend({
    type: "signup",
    email: parsed.data,
    options: { emailRedirectTo: await confirmRedirect(next) },
  });

  if (error && isRateLimited(error)) {
    return { status: "error", message: "Too many emails were sent. Wait a few minutes and try again." };
  }

  return { status: "success", message: CONFIRM_SENT };
}

export async function requestPasswordReset(
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const parsed = emailSchema.safeParse(formData.get("email"));
  if (!parsed.success) {
    return { status: "error", message: firstIssue(parsed.error) };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data, {
    redirectTo: await confirmRedirect("/reset-password"),
  });

  if (error && isRateLimited(error)) {
    return { status: "error", message: "Too many emails were sent. Wait a few minutes and try again." };
  }

  return { status: "success", message: RESET_SENT };
}

export async function updatePassword(
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const parsed = newPasswordSchema.safeParse({
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
  });
  if (!parsed.success) {
    return { status: "error", message: firstIssue(parsed.error) };
  }

  const user = await getSessionUser();
  if (!user) {
    return {
      status: "error",
      message: "This reset link is invalid or expired. Request a new one.",
    };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error && !isSamePassword(error)) {
    if (isRateLimited(error)) {
      return { status: "error", message: "Too many attempts. Wait a few minutes and try again." };
    }
    return {
      status: "error",
      message: "Could not update the password. Request a new reset link and try again.",
    };
  }

  await supabase.auth.signOut({ scope: "others" });
  await recordAudit({
    action: "auth.password_reset",
    actorId: user.id,
    resourceType: "profile",
    resourceId: user.id,
  });
  redirect(await resolvePostAuthRedirect(user.id, "/dashboard"));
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
