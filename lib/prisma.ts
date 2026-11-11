import "server-only";

import { PrismaPg } from "@prisma/adapter-pg";

import { PrismaClient } from "@/lib/generated/prisma/client";

/** Bump when the generated client gains fields so a hot reload drops the cached client. */
const PRISMA_CLIENT_REVISION = 9;

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
  prismaRevision?: number;
};

function getPrismaClient() {
  if (globalForPrisma.prisma && globalForPrisma.prismaRevision === PRISMA_CLIENT_REVISION) {
    return globalForPrisma.prisma;
  }

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is not set.");
  }
  const client = new PrismaClient({
    adapter: new PrismaPg({ connectionString }),
  });
  globalForPrisma.prisma = client;
  globalForPrisma.prismaRevision = PRISMA_CLIENT_REVISION;
  return client;
}

/** Created on first use so builds and env-less imports don't need DATABASE_URL. */
export const prisma = new Proxy({} as PrismaClient, {
  get(_target, property) {
    const client = getPrismaClient();
    const value = Reflect.get(client, property, client);
    return typeof value === "function" ? value.bind(client) : value;
  },
});
