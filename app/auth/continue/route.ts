import { redirect } from "next/navigation";
import { connection } from "next/server";

import { getSessionUser } from "@/lib/auth";
import { resolvePostAuthRedirect } from "@/lib/auth/post-login-redirect";

/** Resolves admin vs user landing when an already signed-in user opens /login or /signup. */
export async function GET(request: Request) {
  await connection();
  const user = await getSessionUser();
  if (!user) {
    redirect("/login");
  }
  const next = new URL(request.url).searchParams.get("next");
  redirect(await resolvePostAuthRedirect(user.id, next));
}
