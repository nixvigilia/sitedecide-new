import "server-only";

import { normalizeCountryCode, type IsoCountryCode } from "@/lib/map/countries";
import { prisma } from "@/lib/prisma";

export type ProfileInput = {
  id: string;
  email: string | null;
  fullName: string | null;
  avatarUrl: string | null;
};

/**
 * Idempotent profile sync. The auth.users trigger normally creates the row;
 * this covers users created before that migration was applied.
 */
export async function upsertProfile(input: ProfileInput) {
  return prisma.profile.upsert({
    where: { id: input.id },
    create: input,
    update: {
      email: input.email,
      fullName: input.fullName ?? undefined,
      avatarUrl: input.avatarUrl ?? undefined,
    },
    select: { id: true },
  });
}

export async function findProfileById(id: string) {
  return prisma.profile.findUnique({
    where: { id },
    select: { id: true, email: true, fullName: true, avatarUrl: true },
  });
}

export async function findProfileSearchCountryCode(userId: string): Promise<IsoCountryCode | null> {
  const profile = await prisma.profile.findUnique({
    where: { id: userId },
    select: { searchCountryCode: true },
  });
  return normalizeCountryCode(profile?.searchCountryCode);
}

export async function updateProfileSearchCountryCode(
  userId: string,
  countryCode: IsoCountryCode | null,
) {
  return prisma.profile.update({
    where: { id: userId },
    data: { searchCountryCode: countryCode },
    select: { searchCountryCode: true },
  });
}

export async function findProfileIsAdmin(id: string) {
  const profile = await prisma.profile.findUnique({
    where: { id },
    select: { isAdmin: true },
  });
  return profile?.isAdmin === true;
}

/** Auth user row used to tell a new signup from an email that already has an account. */
export async function findAuthUserByEmail(email: string) {
  const rows = await prisma.$queryRaw<Array<{ id: string; confirmed: boolean }>>`
    select id::text as id, (email_confirmed_at is not null) as confirmed
    from auth.users
    where lower(email) = lower(${email})
    limit 1
  `;
  return rows[0] ?? null;
}

export async function findProfileByEmail(email: string) {
  return prisma.profile.findFirst({
    where: { email: { equals: email, mode: "insensitive" } },
    select: { id: true, email: true, fullName: true, isAdmin: true },
  });
}

export class LastAdminError extends Error {
  constructor() {
    super("The last administrator cannot be removed.");
    this.name = "LastAdminError";
  }
}

/** Flips is_admin inside the transaction the database trigger allows. */
export async function setProfileAdminFlag(userId: string, isAdmin: boolean) {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`select set_config('app.allow_admin_change', 'on', true)`;
    if (!isAdmin) {
      const [admins, target] = await Promise.all([
        tx.profile.count({ where: { isAdmin: true } }),
        tx.profile.findUnique({ where: { id: userId }, select: { isAdmin: true } }),
      ]);
      if (target?.isAdmin && admins <= 1) {
        throw new LastAdminError();
      }
    }
    return tx.profile.update({
      where: { id: userId },
      data: { isAdmin },
      select: { id: true, email: true, isAdmin: true },
    });
  });
}
