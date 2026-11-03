import { config } from "dotenv";
import { PrismaPg } from "@prisma/adapter-pg";

import { readSeedAdminCredentials, seedAdminEnvHelp } from "../lib/admin/seed-config";
import { ensureSeedAdminAccount, grantSeedAdmin } from "../lib/admin/seed-user";
import { PrismaClient } from "../lib/generated/prisma/client";
import { createServiceRoleClient } from "../lib/supabase/service-role";

config({ path: [".env.local", ".env"], quiet: true });

async function main() {
  const credentials = readSeedAdminCredentials();
  if (!credentials) {
    console.error(seedAdminEnvHelp());
    process.exit(1);
  }

  const connectionString = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
  if (!connectionString) {
    console.error("DATABASE_URL is not set.");
    process.exit(1);
  }

  let supabase;
  try {
    supabase = createServiceRoleClient();
  } catch (error) {
    console.error(error instanceof Error ? error.message : seedAdminEnvHelp());
    process.exit(1);
  }

  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
  try {
    const userId = await ensureSeedAdminAccount(supabase, prisma, credentials);
    const profile = await grantSeedAdmin(prisma, userId);
    console.log(`Admin ready: ${profile.email ?? credentials.email}`);
    console.log("Sign in at /login with SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD.");
  } catch (error) {
    console.error(error instanceof Error ? error.message : "Admin seed failed.");
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

void main();
