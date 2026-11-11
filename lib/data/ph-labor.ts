import "server-only";

import { prisma } from "@/lib/prisma";
import { PH_FIES_RELEASE, PH_OWS_RELEASE } from "@/lib/ph-labor/release";

export async function findPhRegionalWage(regionPsgc: string) {
  return prisma.phRegionalWage.findUnique({
    where: { releaseId_regionPsgc: { releaseId: PH_OWS_RELEASE.id, regionPsgc } },
    select: { basicPay: true, allowance: true, wageRate: true, regionPsgc: true },
  });
}

export async function findPhIndustryWage(industryKey: string) {
  return prisma.phIndustryWage.findUnique({
    where: { releaseId_industryKey: { releaseId: PH_OWS_RELEASE.id, industryKey } },
    select: { industryKey: true, label: true, basicPay: true, allowance: true, wageRate: true },
  });
}

export type PhFamilyIncomeRow = {
  psgc: string;
  level: "region" | "province" | "city";
  name: string;
  year: number;
  preliminary: boolean;
  families: number;
  averageIncomePhp: number;
  averageExpenditurePhp: number;
};

/** Narrowest published FIES place that has a 2023 row: HUC, then province, then region. */
export async function findPhFamilyIncomeForPlace(input: {
  cityPsgc: string | null;
  provincePsgc: string | null;
  regionPsgc: string;
}): Promise<PhFamilyIncomeRow[]> {
  const places = [
    input.cityPsgc ? { psgc: input.cityPsgc, level: "city" as const } : null,
    input.provincePsgc ? { psgc: input.provincePsgc, level: "province" as const } : null,
    { psgc: input.regionPsgc, level: "region" as const },
  ].filter((place): place is { psgc: string; level: "region" | "province" | "city" } => place != null);

  const rows = await prisma.phFamilyIncome.findMany({
    where: {
      releaseId: PH_FIES_RELEASE.id,
      year: { in: [2023, 2025] },
      OR: places.map((place) => ({ psgc: place.psgc, level: place.level })),
    },
    select: {
      psgc: true,
      level: true,
      name: true,
      year: true,
      preliminary: true,
      families: true,
      averageIncomePhp: true,
      averageExpenditurePhp: true,
    },
  });

  for (const place of places) {
    const matched = rows.filter((row) => row.psgc === place.psgc && row.level === place.level);
    if (matched.some((row) => row.year === 2023)) return matched;
  }
  return [];
}
