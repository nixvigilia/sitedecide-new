import type { Metadata } from "next";

import { ResetPasswordForm } from "@/components/auth/reset-password-form";
import { getSessionUser } from "@/lib/auth";

export const metadata: Metadata = {
  title: "Choose a new password - SiteDecide",
  robots: "noindex",
};

/** Session is read on every request to decide whether the reset link is still valid. */
export const instant = false;

export default async function ResetPasswordPage() {
  const user = await getSessionUser();
  return <ResetPasswordForm canReset={Boolean(user)} />;
}
