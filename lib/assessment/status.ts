import type { SiteAssessment } from "@/lib/assessment/schema";

export type AssessmentStatus = {
  hasBrief: boolean;
  computedAt: string;
  methodologyVersion: string;
};

export function summarizeAssessment(assessment: SiteAssessment | null): AssessmentStatus | null {
  if (!assessment) return null;
  return {
    hasBrief: true,
    computedAt: assessment.computedAt,
    methodologyVersion: assessment.methodologyVersion,
  };
}
