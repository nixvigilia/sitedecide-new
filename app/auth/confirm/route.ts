import { type NextRequest, NextResponse } from "next/server";

import { destinationAfterEmailLink } from "@/lib/auth/complete-email-link";
import { parseEmailLinkType } from "@/lib/auth/email-link";
import { recordSecurity } from "@/lib/logging/record";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const tokenHash = searchParams.get("token_hash");
  const type = parseEmailLinkType(searchParams.get("type"));
  const code = searchParams.get("code");
  const next = searchParams.get("next");
  const supabase = await createClient();

  const sessionUser = await (async () => {
    if (tokenHash && type) {
      const { data, error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
      return error ? null : data.user;
    }
    if (code) {
      const { data, error } = await supabase.auth.exchangeCodeForSession(code);
      return error ? null : data.user;
    }
    return null;
  })();

  if (sessionUser) {
    const destination = await destinationAfterEmailLink(sessionUser, type, next);
    return NextResponse.redirect(new URL(destination, origin));
  }

  await recordSecurity({
    classification: "auth.oauth.invalid_code",
    metadata: { provider: "email" },
  });
  return NextResponse.redirect(new URL("/login?error=callback", origin));
}
