import "server-only";

import { findProfileIsAdmin } from "@/lib/data/user";

import { postAuthPath } from "./post-login-path";

export { postAuthPath } from "./post-login-path";

export async function resolvePostAuthRedirect(userId: string, next: unknown) {
  return postAuthPath(await findProfileIsAdmin(userId), next);
}
