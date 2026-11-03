export type SeedAdminCredentials = {
  email: string;
  password: string;
};

const MIN_PASSWORD_LENGTH = 8;

type SeedAdminEnv = {
  SEED_ADMIN_EMAIL?: string;
  SEED_ADMIN_PASSWORD?: string;
};

/** Reads SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD from the environment. */
export function readSeedAdminCredentials(env?: SeedAdminEnv): SeedAdminCredentials | null {
  const email = (env?.SEED_ADMIN_EMAIL ?? process.env.SEED_ADMIN_EMAIL)
    ?.trim()
    .toLowerCase();
  const password = env?.SEED_ADMIN_PASSWORD ?? process.env.SEED_ADMIN_PASSWORD ?? "";
  if (!email || password.length < MIN_PASSWORD_LENGTH) return null;
  return { email, password };
}

export function seedAdminEnvHelp(): string {
  return [
    "Set SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD in .env (password at least 8 characters).",
    "Also set SUPABASE_SERVICE_ROLE_KEY (local: run `supabase status` and copy SERVICE_ROLE_KEY).",
    "Then run: pnpm seed:admin",
  ].join(" ");
}
