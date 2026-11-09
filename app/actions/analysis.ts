"use server";

import { z } from "zod";

import { comparePlaces } from "@/lib/assessment/compare";
import { requireUser } from "@/lib/auth";
import { deleteAnalysisForUser, findAnalysesForComparison } from "@/lib/data/analysis";
import { recordAudit } from "@/lib/logging/record";

export async function deleteAnalysis(analysisId: string) {
  const user = await requireUser();
  if (!z.uuid().safeParse(analysisId).success) return { deleted: false };
  const deleted = await deleteAnalysisForUser(analysisId, user.id);
  if (deleted.count > 0) {
    await recordAudit({
      action: "analysis.deleted",
      actorId: user.id,
      resourceType: "analysis",
      resourceId: analysisId,
    });
  }
  return { deleted: deleted.count > 0 };
}

export async function compareSavedAnalyses(analysisIds: string[]) {
  const user = await requireUser();
  const parsed = z.array(z.uuid()).min(2).max(3).safeParse(analysisIds);
  if (!parsed.success) return { ok: false as const, message: "Pick two or three saved places." };
  const saved = await findAnalysesForComparison(user.id);
  const chosen = parsed.data.flatMap((id) => {
    const place = saved.find((row) => row.id === id);
    return place ? [place] : [];
  });
  if (chosen.length !== parsed.data.length) {
    return { ok: false as const, message: "One of those places is no longer saved." };
  }
  return comparePlaces(chosen);
}
