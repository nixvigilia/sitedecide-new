import "server-only";

import type { User } from "@supabase/supabase-js";

import { emailLinkDestination, type EmailLinkType } from "@/lib/auth/email-link";
import { resolvePostAuthRedirect } from "@/lib/auth/post-login-redirect";
import { upsertProfile } from "@/lib/data/user";
import { recordAudit } from "@/lib/logging/record";

/** Where to send the browser after an email link creates a session. */
export async function destinationAfterEmailLink(
  user: User,
  type: EmailLinkType | null,
  next: unknown,
) {
  if (emailLinkDestination(type, next) === "reset") {
    return "/reset-password";
  }

  const metadata = user.user_metadata ?? {};
  await upsertProfile({
    id: user.id,
    email: user.email ?? null,
    fullName:
      typeof metadata.full_name === "string"
        ? metadata.full_name
        : typeof metadata.name === "string"
          ? metadata.name
          : null,
    avatarUrl:
      typeof metadata.avatar_url === "string"
        ? metadata.avatar_url
        : typeof metadata.picture === "string"
          ? metadata.picture
          : null,
  });
  await recordAudit({
    action: "auth.sign_up",
    actorId: user.id,
    resourceType: "profile",
    resourceId: user.id,
    metadata: { method: type ?? "email" },
  });
  return resolvePostAuthRedirect(user.id, next);
}
