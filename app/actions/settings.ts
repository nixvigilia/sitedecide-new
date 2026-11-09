"use server";

import { z } from "zod";

import { requireUser } from "@/lib/auth";
import { recordAudit } from "@/lib/logging/record";
import {
  findProfileSearchCountryCode,
  updateProfileSearchCountryCode,
} from "@/lib/data/user";
import { listCountryOptions, normalizeCountryCode } from "@/lib/map/countries";

export async function getUserSearchCountry() {
  const user = await requireUser();
  const code = await findProfileSearchCountryCode(user.id);
  return { code, options: listCountryOptions() };
}

const countrySchema = z
  .string()
  .trim()
  .length(2)
  .transform((value) => value.toUpperCase())
  .refine((value) => normalizeCountryCode(value) !== null, "Invalid country code.");

export async function setUserSearchCountry(countryCode: string | null) {
  const user = await requireUser();
  if (countryCode === null || countryCode === "") {
    await updateProfileSearchCountryCode(user.id, null);
    await recordAudit({
      action: "account.preference.update",
      actorId: user.id,
      resourceType: "profile",
      resourceId: user.id,
      metadata: { searchCountryCode: null },
    });
    return { code: null as string | null };
  }
  const parsed = countrySchema.safeParse(countryCode);
  if (!parsed.success) {
    throw new Error("Invalid country code.");
  }
  const country = normalizeCountryCode(parsed.data);
  if (!country) {
    throw new Error("Invalid country code.");
  }
  await updateProfileSearchCountryCode(user.id, country);
  await recordAudit({
    action: "account.preference.update",
    actorId: user.id,
    resourceType: "profile",
    resourceId: user.id,
    metadata: { searchCountryCode: country },
  });
  return { code: country };
}
