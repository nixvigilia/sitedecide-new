import { describe, expect, it } from "vitest";

import { isAdministrator } from "@/lib/auth/is-admin";

describe("isAdministrator", () => {
  it("denies missing and false flags", () => {
    expect(isAdministrator(false)).toBe(false);
    expect(isAdministrator(null)).toBe(false);
    expect(isAdministrator(undefined)).toBe(false);
  });

  it("allows only an explicit admin flag", () => {
    expect(isAdministrator(true)).toBe(true);
  });
});
