import { describe, expect, it } from "vitest";

import { postAuthPath } from "@/lib/auth/post-login-path";

describe("postAuthPath", () => {
  it("sends admins to /admin when no explicit next path", () => {
    expect(postAuthPath(true, null)).toBe("/admin");
  });

  it("honors a deep link next path for admins", () => {
    expect(postAuthPath(true, "/dashboard/chat")).toBe("/dashboard/chat");
  });

  it("sends non-admins to /dashboard by default", () => {
    expect(postAuthPath(false, undefined)).toBe("/dashboard");
  });
});
