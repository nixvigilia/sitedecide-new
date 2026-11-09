import { safeNextPath } from "@/lib/safe-redirect";

const EMAIL_LINK_TYPES = ["signup", "invite", "magiclink", "recovery", "email_change", "email"] as const;

export type EmailLinkType = (typeof EMAIL_LINK_TYPES)[number];

export function parseEmailLinkType(value: string | null): EmailLinkType | null {
  if (value && (EMAIL_LINK_TYPES as readonly string[]).includes(value)) {
    return value as EmailLinkType;
  }
  return null;
}

/** Recovery links always land on the password form. Other links continue into the app. */
export function emailLinkDestination(type: EmailLinkType | null, next: unknown): "reset" | "app" {
  if (type === "recovery" || safeNextPath(next, "") === "/reset-password") {
    return "reset";
  }
  return "app";
}
