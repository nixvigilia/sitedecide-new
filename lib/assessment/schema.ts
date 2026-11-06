import { z } from "zod";

import { isochroneProfileSchema } from "@/lib/map/schema";

/**
 * verified = retrieved from an identifiable source as-is
 * estimated = calculated from retrieved data by a documented method
 * interpretation = a reading of the evidence, not a measurement
 * insufficient = no reliable input, so nothing is shown
 */
export const evidenceKindSchema = z.enum(["verified", "estimated", "interpretation", "insufficient"]);
export const confidenceSchema = z.enum(["high", "medium", "low"]);
export const dimensionIdSchema = z.enum(["market", "competition", "accessibility", "people", "amenities"]);

const placeSchema = z.object({
  name: z.string(),
  latitude: z.number(),
  longitude: z.number(),
  distanceMeters: z.number(),
});

const bandSchema = z.object({
  radiusMeters: z.number(),
  count: z.number().int(),
  /** The provider cap was reached before this radius, so the true count is higher. */
  atLeast: z.boolean(),
});

export const placeGroupSchema = z.object({
  key: z.string(),
  label: z.string(),
  role: z.enum(["direct", "indirect", "demand", "transit"]),
  categoryIds: z.array(z.string()),
  /** False when every request for this group failed. Nothing below is meaningful then. */
  retrieved: z.boolean(),
  returned: z.number().int(),
  capped: z.boolean(),
  /** Radius within which the listing is complete. Null when the provider cap was not reached. */
  completeWithinMeters: z.number().nullable(),
  bands: z.array(bandSchema),
  nearest: z.array(placeSchema),
  sourceId: z.string(),
});

export const travelAreaSchema = z.object({
  profile: isochroneProfileSchema,
  minutes: z.number().int(),
  areaKm2: z.number(),
  referenceAreaKm2: z.number(),
  /** Reachable area divided by an unobstructed circle at the reference speed. */
  reachRatio: z.number(),
  score: z.number().int(),
  sourceId: z.string(),
});

export const dimensionSchema = z.object({
  id: dimensionIdSchema,
  label: z.string(),
  status: evidenceKindSchema,
  score: z.number().int().min(0).max(100).nullable(),
  confidence: confidenceSchema.nullable(),
  methodId: z.string(),
  method: z.string(),
  inputs: z.array(z.string()),
  reason: z.string().nullable(),
  relevance: z.enum(["core", "supporting"]),
});

export const findingSchema = z.object({
  kind: z.enum(["strength", "risk", "gap"]),
  text: z.string(),
  basis: z.literal("interpretation"),
});

export const sourceSchema = z.object({
  id: z.string(),
  provider: z.string(),
  url: z.string(),
  retrievedAt: z.string(),
  coverage: z.string(),
  limitation: z.string(),
});

export const siteAssessmentSchema = z.object({
  methodologyVersion: z.string(),
  /** Omitted on assessments saved before the current template set. */
  templateRevision: z.string().optional(),
  templateId: z.string(),
  templateLabel: z.string(),
  site: z.object({ label: z.string(), latitude: z.number(), longitude: z.number() }),
  computedAt: z.string(),
  dimensions: z.array(dimensionSchema),
  direct: placeGroupSchema,
  indirect: z.array(placeGroupSchema),
  demand: z.array(placeGroupSchema),
  transit: placeGroupSchema,
  transitWithinWalk: z.number().int().nullable(),
  travel: z.array(travelAreaSchema),
  findings: z.array(findingSchema),
  sources: z.array(sourceSchema),
});

export type EvidenceKind = z.infer<typeof evidenceKindSchema>;
export type Confidence = z.infer<typeof confidenceSchema>;
export type DimensionId = z.infer<typeof dimensionIdSchema>;
export type PlaceGroup = z.infer<typeof placeGroupSchema>;
export type TravelArea = z.infer<typeof travelAreaSchema>;
export type AssessmentDimension = z.infer<typeof dimensionSchema>;
export type AssessmentFinding = z.infer<typeof findingSchema>;
export type AssessmentSource = z.infer<typeof sourceSchema>;
export type SiteAssessment = z.infer<typeof siteAssessmentSchema>;

export function parseSiteAssessment(value: unknown): SiteAssessment | null {
  const parsed = siteAssessmentSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}
