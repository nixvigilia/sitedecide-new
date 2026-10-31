"use server";

import { sendLaunchSignupNotification } from "@/lib/email/send-launch-signup-notification";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type SubmitLaunchNotifyResult =
  | { ok: true }
  | { ok: false; error: string };

export async function submitLaunchNotify(
  email: string,
): Promise<SubmitLaunchNotifyResult> {
  const trimmed = email.trim().toLowerCase();

  if (!trimmed || !EMAIL_PATTERN.test(trimmed)) {
    return { ok: false, error: "Enter a valid email address." };
  }

  try {
    await sendLaunchSignupNotification(trimmed);
    return { ok: true };
  } catch (err) {
    console.error("Launch notify signup failed:", err);
    return {
      ok: false,
      error: "Could not submit right now. Please try again in a moment.",
    };
  }
}
