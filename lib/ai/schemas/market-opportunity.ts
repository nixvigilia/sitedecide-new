import { z } from "zod";

import { researchConfidenceSchema, researchEvidenceSchema, researchGapSchema } from "@/lib/ai/schemas/research-finding";

/** Context only. Never read by the scoring methodology. */
export const MARKET_RESEARCH_VERSION = "2026.11-1";

export const marketCategorySchema = z.enum([
  "visitor_arrivals",
  "tourism",
  "accommodation_supply",
  "industry_trend",
  "local_economy",
  "commercial_development",
  "consumer_demand",
  "threat",
]);

export const marketFindingSchema = z.object({
  id: z.string(),
  category: marketCategorySchema,
  finding: z.string(),
  value: z.number().nullable(),
  unit: z.string().nullable(),
  geography: z.string().nullable(),
  period: z.string().nullable(),
  evidence: researchEvidenceSchema,
  confidence: researchConfidenceSchema,
  limitations: z.array(z.string()),
  sourceIds: z.array(z.string()).min(1),
});

export const marketSourceSchema = z.object({
  id: z.string(),
  publisher: z.string(),
  url: z.string(),
  title: z.string().nullable(),
  publishedAt: z.string().nullable(),
  retrievedAt: z.string(),
  excerpt: z.string(),
});

export const marketOpportunityResearchSchema = z.object({
  version: z.string(),
  outcome: z.enum(["completed", "failed"]),
  site: z.object({ label: z.string(), latitude: z.number(), longitude: z.number() }),
  businessCategoryId: z.string().nullable(),
  adminLabel: z.string().nullable(),
  retrievedAt: z.string(),
  findings: z.array(marketFindingSchema),
  gaps: z.array(z.string()),
  gapDetails: z.array(researchGapSchema).optional(),
  sources: z.array(marketSourceSchema),
});

export type MarketCategory = z.infer<typeof marketCategorySchema>;
export type MarketFinding = z.infer<typeof marketFindingSchema>;
export type MarketSource = z.infer<typeof marketSourceSchema>;
export type MarketOpportunityResearch = z.infer<typeof marketOpportunityResearchSchema>;

export const MARKET_LOOKUP_FAILED =
  "The market lookup did not finish for this target location. No demand indicator was confirmed. This is a failed lookup, not a finding that there is no opportunity.";

export function marketLookupFailed(research: { outcome?: string; findings: readonly unknown[]; gaps: readonly string[] }) {
  return (
    research.outcome === "failed" ||
    (research.findings.length === 0 &&
      research.gaps.some(
        (gap) => gap.startsWith("The market lookup did not finish") || gap.includes("could not be looked up"),
      ))
  );
}

export function parseMarketOpportunityResearch(value: unknown): MarketOpportunityResearch | null {
  const parsed = marketOpportunityResearchSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}
