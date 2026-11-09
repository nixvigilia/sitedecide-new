import "server-only";

import { Prisma } from "@/lib/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { parseMarketOpportunityResearch, type MarketOpportunityResearch } from "@/lib/ai/schemas/market-opportunity";
import { parseDemographicsResearch, type DemographicsResearch } from "@/lib/ai/schemas/research-finding";
import { type ComparisonPlace } from "@/lib/assessment/compare";
import { parseSiteAssessment, type SiteAssessment } from "@/lib/assessment/schema";
import { summarizeAssessment } from "@/lib/assessment/status";
import { evaluateSuitability } from "@/lib/assessment/suitability";
import { parseSiteContext, type SiteContext } from "@/lib/site-context/schema";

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

const comparisonSelect = {
  id: true,
  title: true,
  summary: true,
  placeName: true,
  latitude: true,
  longitude: true,
  chatId: true,
  createdAt: true,
  assessment: true,
  siteContext: true,
  researchContext: true,
  marketContext: true,
} as const;

function comparisonPlace(row: {
  id: string;
  title: string;
  placeName: string | null;
  latitude: number;
  longitude: number;
  assessment: unknown;
  siteContext: unknown;
  researchContext: unknown;
  marketContext: unknown;
}): (ComparisonPlace & { templateId: string }) | null {
  const assessment = parseSiteAssessment(row.assessment);
  if (!assessment) return null;
  const siteContext = parseSiteContext(row.siteContext);
  const demographics = parseDemographicsResearch(row.researchContext);
  const market = parseMarketOpportunityResearch(row.marketContext);
  return {
    id: row.id,
    title: row.title,
    placeName: row.placeName,
    latitude: row.latitude,
    longitude: row.longitude,
    templateId: assessment.templateId,
    assessment,
    siteContext,
    suitability: evaluateSuitability({ assessment, demographics, market, siteContext }),
  };
}

export async function listSavedAnalyses(userId: string, limit = 100) {
  const rows = await prisma.analysis.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: limit,
    select: comparisonSelect,
  });
  return rows.map((row) => {
    const compared = comparisonPlace(row);
    return {
      id: row.id,
      title: row.title,
      summary: row.summary,
      placeName: row.placeName,
      latitude: row.latitude,
      longitude: row.longitude,
      chatId: row.chatId,
      createdAt: row.createdAt,
      assessmentStatus: summarizeAssessment(compared?.assessment ?? null),
      templateId: compared?.templateId ?? null,
      templateLabel: compared?.assessment.templateLabel ?? null,
      statusLabel: compared?.suitability.statusLabel ?? null,
    };
  });
}

export type SavedAnalysisListItem = Awaited<ReturnType<typeof listSavedAnalyses>>[number];

/** Newest first. Rows without a stored assessment are omitted. */
export async function findAnalysesForComparison(userId: string) {
  const rows = await prisma.analysis.findMany({
    where: { userId },
    orderBy: { updatedAt: "desc" },
    take: 50,
    select: {
      id: true,
      title: true,
      placeName: true,
      latitude: true,
      longitude: true,
      assessment: true,
      siteContext: true,
      researchContext: true,
      marketContext: true,
    },
  });
  return rows.flatMap((row) => {
    const place = comparisonPlace(row);
    return place ? [place] : [];
  });
}

export async function findAnalysisForUser(analysisId: string, userId: string) {
  return prisma.analysis.findFirst({
    where: { id: analysisId, userId },
    select: {
      ...analysisSummarySelect,
      mapState: true,
      assessment: true,
      siteContext: true,
      researchContext: true,
      marketContext: true,
      updatedAt: true,
    },
  });
}

/** Prisma JSON columns reject `undefined` and some non-JSON values; normalize before write. */
function storedJson(value: unknown) {
  if (value === null || value === undefined) return Prisma.DbNull;
  return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
}

export async function createAnalysis(input: {
  userId: string;
  chatId: string | null;
  title: string;
  summary: string | null;
  placeName: string | null;
  latitude: number;
  longitude: number;
  mapState: unknown;
  assessment: SiteAssessment | null;
  siteContext: SiteContext | null;
  researchContext: DemographicsResearch | null;
  marketContext: MarketOpportunityResearch | null;
}) {
  const fields = {
    title: input.title,
    summary: input.summary,
    placeName: input.placeName,
    latitude: input.latitude,
    longitude: input.longitude,
    mapState: storedJson(input.mapState),
    assessment: storedJson(input.assessment),
    siteContext: storedJson(input.siteContext),
    researchContext: storedJson(input.researchContext),
    marketContext: storedJson(input.marketContext),
  };

  if (input.chatId) {
    const existing = await prisma.analysis.findMany({
      where: { userId: input.userId, chatId: input.chatId },
      orderBy: { updatedAt: "desc" },
      select: { id: true },
    });
    const [keep, ...extras] = existing;
    if (extras.length > 0) {
      await prisma.analysis.deleteMany({
        where: { userId: input.userId, id: { in: extras.map((row) => row.id) } },
      });
    }
    if (keep) {
      const row = await prisma.analysis.update({
        where: { id: keep.id },
        data: fields,
        select: { id: true, title: true },
      });
      return { ...row, overwritten: true as const };
    }
  }

  const row = await prisma.analysis.create({
    data: {
      userId: input.userId,
      chatId: input.chatId,
      ...fields,
    },
    select: { id: true, title: true },
  });
  return { ...row, overwritten: false as const };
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
