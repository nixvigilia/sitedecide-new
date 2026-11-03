import { config } from "dotenv";
import { PrismaPg } from "@prisma/adapter-pg";

import { PrismaClient } from "../lib/generated/prisma/client";
import { purgeExpiredLogs } from "../lib/logging/purge";

config({ path: [".env.local", ".env"], quiet: true });

async function main() {
  const connectionString = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
  if (!connectionString) {
    console.error("DATABASE_URL is not set.");
    process.exit(1);
  }

  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
  try {
    const deleted = await purgeExpiredLogs(prisma);
    console.log(JSON.stringify(deleted));
  } finally {
    await prisma.$disconnect();
  }
}

void main();
