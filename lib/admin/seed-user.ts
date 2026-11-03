import type { SupabaseClient } from "@supabase/supabase-js";

import type { SeedAdminCredentials } from "./seed-config";
import type { PrismaClient } from "../generated/prisma/client";

async function findAuthUserIdByEmail(prisma: PrismaClient, email: string): Promise<string | null> {
  const rows = await prisma.$queryRaw<Array<{ id: string }>>`
    select id::text as id from auth.users where lower(email) = lower(${email}) limit 1
  `;
  return rows[0]?.id ?? null;
}

async function syncProfile(prisma: PrismaClient, userId: string, email: string) {
  await prisma.profile.upsert({
    where: { id: userId },
    create: { id: userId, email },
    update: { email },
    select: { id: true },
  });
}

/** Creates or updates the auth user, ensures a profile row, returns auth user id. */
export async function ensureSeedAdminAccount(
  supabase: SupabaseClient,
  prisma: PrismaClient,
  input: SeedAdminCredentials,
): Promise<string> {
  const existingId =
    (
      await prisma.profile.findFirst({
        where: { email: { equals: input.email, mode: "insensitive" } },
        select: { id: true },
      })
    )?.id ?? (await findAuthUserIdByEmail(prisma, input.email));

  if (existingId) {
    const { error } = await supabase.auth.admin.updateUserById(existingId, {
      password: input.password,
      email_confirm: true,
    });
    if (error) throw error;
    await syncProfile(prisma, existingId, input.email);
    return existingId;
  }

  const { data, error } = await supabase.auth.admin.createUser({
    email: input.email,
    password: input.password,
    email_confirm: true,
  });
  if (error) throw error;
  if (!data.user) throw new Error("Auth user was not returned after create.");

  await syncProfile(prisma, data.user.id, input.email);
  return data.user.id;
}

export async function grantSeedAdmin(prisma: PrismaClient, userId: string) {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`select set_config('app.allow_admin_change', 'on', true)`;
    return tx.profile.update({
      where: { id: userId },
      data: { isAdmin: true },
      select: { id: true, email: true, isAdmin: true },
    });
  });
}
