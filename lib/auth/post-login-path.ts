import { safeNextPath } from "@/lib/safe-redirect";

/** Default landing after sign-in. Admins go to /admin unless `next` targets another path. */
export function postAuthPath(isAdmin: boolean, next: unknown) {
  const path = safeNextPath(next);
  if (path !== "/dashboard") return path;
  return isAdmin ? "/admin" : "/dashboard";
}
