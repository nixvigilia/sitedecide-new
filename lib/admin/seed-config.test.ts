import { describe, expect, it } from "vitest";

import { readSeedAdminCredentials, seedAdminEnvHelp } from "@/lib/admin/seed-config";

describe("readSeedAdminCredentials", () => {
  it("normalizes email and requires a minimum password length", () => {
    expect(
      readSeedAdminCredentials({
        SEED_ADMIN_EMAIL: " Admin@Example.com ",
        SEED_ADMIN_PASSWORD: "12345678",
      }),
    ).toEqual({ email: "admin@example.com", password: "12345678" });
  });

  it("returns null when email or password is missing", () => {
    expect(
      readSeedAdminCredentials({ SEED_ADMIN_EMAIL: "a@b.com", SEED_ADMIN_PASSWORD: "short" }),
    ).toBeNull();
    expect(
      readSeedAdminCredentials({ SEED_ADMIN_EMAIL: "", SEED_ADMIN_PASSWORD: "12345678" }),
    ).toBeNull();
  });

  it("documents required env vars", () => {
    expect(seedAdminEnvHelp()).toContain("SEED_ADMIN_PASSWORD");
    expect(seedAdminEnvHelp()).toContain("SUPABASE_SERVICE_ROLE_KEY");
  });
});
