"use server";

import { redirect } from "next/navigation";
import { z } from "zod";

import { requireUser } from "@/lib/auth";
import { deleteAnalysisForUser } from "@/lib/data/analysis";
import { recordAudit } from "@/lib/logging/record";

export async function deleteAnalysis(analysisId: string) {
  const user = await requireUser();
  if (!z.uuid().safeParse(analysisId).success) return;
  const deleted = await deleteAnalysisForUser(analysisId, user.id);
  if (deleted.count > 0) {
    await recordAudit({
      action: "analysis.deleted",
      actorId: user.id,
      resourceType: "analysis",
      resourceId: analysisId,
    });
  }
  redirect("/dashboard/analyses");
}
