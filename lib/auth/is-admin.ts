/** Server-side admin check. Only an explicit true flag grants access. */
export function isAdministrator(isAdmin: boolean | null | undefined): boolean {
  return isAdmin === true;
}
