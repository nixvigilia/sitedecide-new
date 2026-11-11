import "server-only";

import { prisma } from "@/lib/prisma";

export async function findPhGeographyRelease() {
  return prisma.phGeographyRelease.findFirst({
    orderBy: { asOf: "desc" },
    select: { id: true, asOf: true, sourceUrl: true, publisher: true },
  });
}

export async function countPhGeography() {
  const [regions, provinces, cityMunicipalities, submunicipalities, barangays] = await Promise.all([
    prisma.phRegion.count(),
    prisma.phProvince.count(),
    prisma.phCityMunicipality.count(),
    prisma.phSubmunicipality.count(),
    prisma.phBarangay.count(),
  ]);
  return { regions, provinces, cityMunicipalities, submunicipalities, barangays };
}

export async function findPhBarangayByPsgc(psgc: string) {
  return prisma.phBarangay.findUnique({
    where: { psgc },
    include: {
      region: { select: { psgc: true, name: true, regionName: true } },
      province: { select: { psgc: true, name: true, incomeClassification: true } },
      cityMunicipality: {
        select: { psgc: true, name: true, kind: true, incomeClassification: true },
      },
      submunicipality: { select: { psgc: true, name: true } },
    },
  });
}

/** Place, income class, and parent population for bundled Philippine findings. */
export async function findPhPlaceContextByBarangayPsgc(psgc: string) {
  return prisma.phBarangay.findUnique({
    where: { psgc },
    select: {
      psgc: true,
      name: true,
      urbanRural: true,
      region: { select: { psgc: true, name: true, regionName: true, population2024: true } },
      province: { select: { psgc: true, name: true, incomeClassification: true, population2024: true } },
      cityMunicipality: {
        select: {
          psgc: true,
          name: true,
          kind: true,
          incomeClassification: true,
          population2024: true,
        },
      },
    },
  });
}

/** PSA/BLGF income class for the LGUs that contain a barangay (not household income). */
export async function findPhLguIncomeClassificationByBarangayPsgc(psgc: string) {
  const barangay = await findPhBarangayByPsgc(psgc);
  if (!barangay) return null;

  return {
    barangayPsgc: barangay.psgc,
    province: barangay.province
      ? {
          psgc: barangay.province.psgc,
          name: barangay.province.name,
          incomeClassification: barangay.province.incomeClassification,
        }
      : null,
    cityMunicipality: {
      psgc: barangay.cityMunicipality.psgc,
      name: barangay.cityMunicipality.name,
      kind: barangay.cityMunicipality.kind,
      incomeClassification: barangay.cityMunicipality.incomeClassification,
    },
  };
}

export async function listPhRegions() {
  return prisma.phRegion.findMany({
    orderBy: { psgc: "asc" },
    select: {
      psgc: true,
      name: true,
      regionName: true,
      population2020: true,
      population2024: true,
    },
  });
}
