import { describe, expect, it } from "vitest";

import { loginSchema, newPasswordSchema, signupSchema } from "@/lib/auth/credentials";

describe("credential schemas", () => {
  it("accepts a matching signup password", () => {
    const parsed = signupSchema.safeParse({
      email: "Owner@Example.com",
      password: "Long-enough1!",
      confirmPassword: "Long-enough1!",
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) expect(parsed.data.email).toBe("owner@example.com");
  });

  it("rejects a signup password that does not match", () => {
    const parsed = signupSchema.safeParse({
      email: "owner@example.com",
      password: "Long-enough1!",
      confirmPassword: "Different1!",
    });
    expect(parsed.success).toBe(false);
    if (!parsed.success) expect(parsed.error.issues[0]?.message).toBe("Passwords do not match.");
  });

  it("rejects a password missing a symbol", () => {
    const parsed = newPasswordSchema.safeParse({
      password: "Longenough1",
      confirmPassword: "Longenough1",
    });
    expect(parsed.success).toBe(false);
  });

  it("rejects a short new password", () => {
    const parsed = newPasswordSchema.safeParse({
      password: "short",
      confirmPassword: "short",
    });
    expect(parsed.success).toBe(false);
  });

  it("does not require a confirmation field to sign in", () => {
    expect(
      loginSchema.safeParse({ email: "owner@example.com", password: "long-enough" }).success,
    ).toBe(true);
  });
});
