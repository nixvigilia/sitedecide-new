import "server-only";

import type { Prisma } from "@/lib/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { parseSiteAssessment, type SiteAssessment } from "@/lib/assessment/schema";
import { summarizeAssessment } from "@/lib/assessment/status";

const analysisSummarySelect = {
  id: true,
  title: true,
  summary: true,
  placeName: true,
  latitude: true,
  longitude: true,
  chatId: true,
  createdAt: true,
} as const;

export async function findAnalysesByUserId(userId: string, limit = 50) {
  const rows = await prisma.analysis.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: limit,
    select: { ...analysisSummarySelect, assessment: true },
  });
  return rows.map(({ assessment, ...row }) => ({
    ...row,
    assessmentStatus: summarizeAssessment(parseSiteAssessment(assessment)),
  }));
}

export type AnalysisSummary = Awaited<
  ReturnType<typeof findAnalysesByUserId>
>[number];

export async function findAnalysisForUser(analysisId: string, userId: string) {
  return prisma.analysis.findFirst({
    where: { id: analysisId, userId },
    select: { ...analysisSummarySelect, mapState: true, assessment: true, updatedAt: true },
  });
}

export async function createAnalysis(input: {
  userId: string;
  chatId: string | null;
  title: string;
  summary: string | null;
  placeName: string | null;
  latitude: number;
  longitude: number;
  mapState: Prisma.InputJsonValue | null;
  assessment: SiteAssessment | null;
}) {
  return prisma.analysis.create({
    data: {
      ...input,
      mapState: input.mapState ?? undefined,
      assessment: input.assessment ?? undefined,
    },
    select: { id: true, title: true },
  });
}

export async function deleteAnalysisForUser(analysisId: string, userId: string) {
  return prisma.analysis.deleteMany({ where: { id: analysisId, userId } });
}

export type NearbyAnalysis = {
  id: string;
  title: string;
  placeName: string | null;
  latitude: number;
  longitude: number;
  distanceMeters: number;
};

/**
 * PostGIS radius search over the user's saved analyses. The geography
 * expression must stay identical to analyses_location_geography_idx in
 * supabase/migrations so the GiST index is used.
 */
export async function findAnalysesNearPoint(input: {
  userId: string;
  latitude: number;
  longitude: number;
  radiusMeters: number;
  limit?: number;
}): Promise<NearbyAnalysis[]> {
  const rows = await prisma.$queryRaw<
    Array<Omit<NearbyAnalysis, "distanceMeters"> & { distance_meters: number }>
  >`
    with origin as (
      select extensions.geography(
        extensions.st_setsrid(
          extensions.st_makepoint(${input.longitude}::float8, ${input.latitude}::float8),
          4326
        )
      ) as point
    )
    select
      a.id,
      a.title,
      a.place_name as "placeName",
      a.latitude,
      a.longitude,
      extensions.st_distance(
        extensions.geography(extensions.st_setsrid(extensions.st_makepoint(a.longitude, a.latitude), 4326)),
        origin.point
      ) as distance_meters
    from public.analyses a, origin
    where a.user_id = ${input.userId}::uuid
      and extensions.st_dwithin(
        extensions.geography(extensions.st_setsrid(extensions.st_makepoint(a.longitude, a.latitude), 4326)),
        origin.point,
        ${input.radiusMeters}::float8
      )
    order by distance_meters
    limit ${input.limit ?? 10}
  `;

  return rows.map(({ distance_meters, ...row }) => ({
    ...row,
    distanceMeters: Math.round(Number(distance_meters)),
  }));
}
