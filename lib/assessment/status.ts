import type { SiteAssessment } from "@/lib/assessment/schema";

export type AssessmentStatus = {
  /** Labels of dimensions that received a score. */
  scored: string[];
  insufficientCount: number;
  computedAt: string;
  methodologyVersion: string;
};

export function summarizeAssessment(assessment: SiteAssessment | null): AssessmentStatus | null {
  if (!assessment) return null;
  const scored = assessment.dimensions.filter((dimension) => dimension.score !== null);
  return {
    scored: scored.map((dimension) => dimension.label),
    insufficientCount: assessment.dimensions.length - scored.length,
    computedAt: assessment.computedAt,
    methodologyVersion: assessment.methodologyVersion,
  };
}
