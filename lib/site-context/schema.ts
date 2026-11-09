import { z } from "zod";

/**
 * Development outlook and hazard screening for one site. Stored beside the
 * scored assessment and never read by the scoring methodology.
 */
export const SITE_CONTEXT_VERSION = "2026.11-2";

/** official = government or agency, developer = project owner, news = press, mapped = OpenStreetMap feature */
export const sourceTierSchema = z.enum(["official", "developer", "news", "mapped"]);

export const contextSourceSchema = z.object({
  id: z.string(),
  provider: z.string(),
  url: z.string(),
  title: z.string().nullable(),
  tier: sourceTierSchema,
  publishedAt: z.string().nullable(),
  retrievedAt: z.string(),
  coverage: z.string(),
  limitation: z.string(),
});

export const developmentCategorySchema = z.enum([
  "commercial",
  "residential",
  "transport",
  "institutional",
  "industrial",
]);

export const developmentStatusSchema = z.enum([
  "proposed",
  "announced",
  "approved",
  "under_construction",
  "operational",
  "delayed_or_suspended",
  "unknown",
]);

export const confidenceSchema = z.enum(["high", "medium", "low"]);

export const developmentSchema = z.object({
  id: z.string(),
  name: z.string(),
  category: developmentCategorySchema,
  status: developmentStatusSchema,
  /** Null when the source does not place the project precisely. Never a city centroid. */
  latitude: z.number().nullable(),
  longitude: z.number().nullable(),
  distanceMeters: z.number().nullable(),
  expectedCompletion: z.string().nullable(),
  actualCompletion: z.string().nullable(),
  developerOrAgency: z.string().nullable(),
  publishedAt: z.string().nullable(),
  lastVerifiedAt: z.string(),
  /** Upcoming, or kept aside because the evidence is stale or incomplete. */
  outlook: z.enum(["upcoming", "existing", "needs_verification"]),
  businessRelevance: z.string(),
  confidence: confidenceSchema,
  sourceIds: z.array(z.string()).min(1),
});

export const hazardCategorySchema = z.enum([
  "river_flood",
  "urban_flood",
  "coastal_flood",
  "earthquake",
  "landslide",
  "tropical_cyclone",
  "wildfire",
  "tsunami",
  "volcano",
  "extreme_heat",
  "water_scarcity",
]);

/** historical = past events, observed = measured now, modeled = hazard model, projected = future scenario */
export const hazardEvidenceSchema = z.enum(["historical", "observed", "modeled", "projected"]);

export const hazardIncidentSchema = z.object({
  label: z.string(),
  latitude: z.number(),
  longitude: z.number(),
  distanceMeters: z.number(),
  occurredAt: z.string(),
  magnitude: z.number().nullable(),
  url: z.string().nullable(),
});

export const hazardSchema = z.object({
  id: z.string(),
  category: hazardCategorySchema,
  label: z.string(),
  /** Provider classification as published, e.g. High, Medium, Low, Very low. */
  classification: z.string(),
  evidence: hazardEvidenceSchema,
  coverage: z.string(),
  resolution: z.string(),
  datasetVersion: z.string().nullable(),
  publishedAt: z.string().nullable(),
  retrievedAt: z.string(),
  limitation: z.string(),
  businessNote: z.string(),
  incidents: z.array(hazardIncidentSchema),
  sourceIds: z.array(z.string()).min(1),
});

/** A check that could not run, so the report can say so instead of staying silent. */
export const contextGapSchema = z.object({
  layer: z.enum(["developments", "hazards"]),
  text: z.string(),
});

export const siteContextSchema = z.object({
  version: z.string(),
  site: z.object({ label: z.string(), latitude: z.number(), longitude: z.number() }),
  countryCode: z.string().nullable(),
  adminLabel: z.string().nullable(),
  retrievedAt: z.string(),
  templateId: z.string(),
  radiusMeters: z.number(),
  transportRadiusMeters: z.number(),
  developments: z.array(developmentSchema),
  hazards: z.array(hazardSchema),
  gaps: z.array(contextGapSchema),
  sources: z.array(contextSourceSchema),
});

export type SourceTier = z.infer<typeof sourceTierSchema>;
export type ContextSource = z.infer<typeof contextSourceSchema>;
export type DevelopmentCategory = z.infer<typeof developmentCategorySchema>;
export type DevelopmentStatus = z.infer<typeof developmentStatusSchema>;
export type Development = z.infer<typeof developmentSchema>;
export type HazardCategory = z.infer<typeof hazardCategorySchema>;
export type Hazard = z.infer<typeof hazardSchema>;
export type HazardIncident = z.infer<typeof hazardIncidentSchema>;
export type ContextGap = z.infer<typeof contextGapSchema>;
export type SiteContext = z.infer<typeof siteContextSchema>;

export function parseSiteContext(value: unknown): SiteContext | null {
  const parsed = siteContextSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}
