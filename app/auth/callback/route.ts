import { NextResponse, type NextRequest } from "next/server";

import { emailLinkDestination, parseEmailLinkType } from "@/lib/auth/email-link";
import { resolvePostAuthRedirect } from "@/lib/auth/post-login-redirect";
import { upsertProfile } from "@/lib/data/user";
import { recordAudit, recordSecurity } from "@/lib/logging/record";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");

  if (code) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error && data.user) {
      const next = searchParams.get("next");
      const linkType = parseEmailLinkType(searchParams.get("type"));
      if (emailLinkDestination(linkType, next) === "reset") {
        return NextResponse.redirect(new URL("/reset-password", origin));
      }

      const metadata = data.user.user_metadata ?? {};
      const provider =
        typeof data.user.app_metadata?.provider === "string"
          ? data.user.app_metadata.provider
          : "email";
      await upsertProfile({
        id: data.user.id,
        email: data.user.email ?? null,
        fullName: metadata.full_name ?? metadata.name ?? null,
        avatarUrl: metadata.avatar_url ?? metadata.picture ?? null,
      });
      await recordAudit({
        action: provider === "google" ? "auth.oauth.google" : "auth.sign_up",
        actorId: data.user.id,
        resourceType: "profile",
        resourceId: data.user.id,
        metadata: { provider },
      });
      const destination = await resolvePostAuthRedirect(data.user.id, next);
      return NextResponse.redirect(new URL(destination, origin));
    }
  }

  await recordSecurity({
    classification: "auth.oauth.invalid_code",
    metadata: { provider: "callback" },
  });
  return NextResponse.redirect(new URL("/login?error=callback", origin));
}
