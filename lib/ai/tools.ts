import "server-only";

import { tool } from "ai";
import { z } from "zod";

import { researchDemographics } from "@/lib/ai/agents/demographics-researcher";
import { researchMarketOpportunity } from "@/lib/ai/agents/market-opportunity-researcher";
import { canReuseDemographicsResearch, canReuseMarketResearch } from "@/lib/ai/research-from-messages";
import type { MarketOpportunityResearch } from "@/lib/ai/schemas/market-opportunity";
import type { DemographicsResearch } from "@/lib/ai/schemas/research-finding";
import { comparePlaces, selectPlacesToCompare } from "@/lib/assessment/compare";
import { assessmentForAdviser } from "@/lib/assessment/report";
import { parseSiteAssessment } from "@/lib/assessment/schema";
import { evaluateSuitability } from "@/lib/assessment/suitability";
import { runToolSafely } from "@/lib/ai/tool-errors";
import { searchWeb } from "@/lib/ai/web-search";
import { findChatForUser } from "@/lib/data/chat";
import {
  createAnalysis,
  findAnalysesForComparison,
  findAnalysesNearPoint,
} from "@/lib/data/analysis";
import { findBarangaysInCatchment } from "@/lib/data/barangay";
import { findProfileSearchCountryCode } from "@/lib/data/user";
import { recordAudit } from "@/lib/logging/record";
import { normalizeCountryCode } from "@/lib/map/countries";
import { chartSpecSchema } from "@/lib/charts/schema";
import {
  coordinatesSchema,
  isochroneProfileSchema,
  mapViewSchema,
  overlayOnLockedSite,
  type MapView,
} from "@/lib/map/schema";
import { geocodePlace } from "@/lib/mapbox/search";
import { getPoiProvider } from "@/lib/poi/provider";
import { getAnalysisTemplate } from "@/lib/assessment/templates";
import { computeSiteAssessment } from "@/lib/assessment/engine";
import type { OperatingModel } from "@/lib/assessment/operating-model";
import { isSameSite } from "@/lib/assessment/from-messages";
import type { SiteAssessment } from "@/lib/assessment/schema";
import {
  addCitedDevelopment,
  CitationRejectedError,
  researchSiteContext,
} from "@/lib/site-context/research";
import {
  developmentCategorySchema,
  developmentStatusSchema,
  type SiteContext,
} from "@/lib/site-context/schema";

type ToolContext = {
  userId: string;
  chatId: string;
  lockedMap: MapView | null;
  businessCategoryId: string | null;
  operatingModel?: OperatingModel | null;
  /** Latest assessment of the locked site from earlier turns, attached on save. */
  previousAssessment: SiteAssessment | null;
  /** Latest outlook and hazard snapshot of the locked site from earlier turns, attached on save. */
  previousSiteContext: SiteContext | null;
  /** Latest demographics research of the locked site from earlier turns, reused and attached on save. */
  previousResearch: DemographicsResearch | null;
  /** Latest market-opportunity research of the locked site from earlier turns. */
  previousMarket: MarketOpportunityResearch | null;
};

const countrySchema = z
  .string()
  .trim()
  .length(2)
  .transform((value) => value.toUpperCase())
  .refine((value) => normalizeCountryCode(value) !== null, "Invalid country code.")
  .optional()
  .describe("Optional ISO 3166 alpha-2 override. Omit to use the user's default country, if any.");

const categorySchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(2)
  .max(60)
  .regex(/^[a-z0-9_-]+$/)
  .describe("Mapbox category id, e.g. cafe, restaurant, gym, grocery.");

export function createSiteDecideTools({
  userId,
  chatId,
  lockedMap,
  businessCategoryId,
  operatingModel = null,
  previousAssessment,
  previousSiteContext,
  previousResearch,
  previousMarket,
}: ToolContext) {
  const lockedSite = lockedMap?.markers.find((marker) => marker.kind === "site") ?? null;
  let currentAssessment = previousAssessment;
  let currentSiteContext = previousSiteContext;
  let currentResearch = previousResearch;
  let currentMarket = previousMarket;

  function suitabilityFor(latitude: number, longitude: number) {
    if (!currentAssessment || !isSameSite(currentAssessment.site, { latitude, longitude })) return null;
    return evaluateSuitability({
      assessment: currentAssessment,
      demographics:
        currentResearch && isSameSite(currentResearch.site, { latitude, longitude }) ? currentResearch : null,
      market: currentMarket && isSameSite(currentMarket.site, { latitude, longitude }) ? currentMarket : null,
      siteContext:
        currentSiteContext && isSameSite(currentSiteContext.site, { latitude, longitude }) ? currentSiteContext : null,
    });
  }

  const tools = {
    assessSite: tool({
      description:
        "Gather location evidence for the locked site and the user's business: nearby competitors, travel areas, and nearby places. Uses the locked site only. Call once before answering whether the site fits or a guided question about competitors, access, or what is nearby. Do not treat the result as a score.",
      toModelOutput: ({ output }) => {
        const assessment = parseSiteAssessment(output);
        return {
          type: "json" as const,
          value: assessment ? assessmentForAdviser(assessment) : { unavailable: true },
        };
      },
      inputSchema: z.object({
        travelProfiles: z
          .array(isochroneProfileSchema)
          .min(1)
          .max(3)
          .default(["walking", "driving"])
          .describe("Travel modes to measure with a 10-minute area. Defaults to walking and driving."),
      }),
      execute: async ({ travelProfiles }) =>
        runToolSafely("assessSite", async () => {
          if (!lockedSite) throw new Error("No site is locked.");
          const assessment = await computeSiteAssessment({
            site: {
              label: lockedSite.label,
              latitude: lockedSite.latitude,
              longitude: lockedSite.longitude,
            },
            businessCategoryId,
            purchase: operatingModel?.purchase ?? null,
            travelProfiles,
            actorId: userId,
          });
          currentAssessment = assessment;
          return assessment;
        }),
    }),

    researchSiteContext: tool({
      description:
        "Research the locked site's development and infrastructure outlook (mapped construction and proposals) and screen environmental hazards (flood, earthquake, landslide, cyclone, and others). Call when the user asks what may change nearby, about upcoming projects, or about natural hazards and disaster risk. These findings explain risk and change. They are not a rating.",
      inputSchema: z.object({}),
      execute: async () =>
        runToolSafely("researchSiteContext", async () => {
          if (!lockedSite) throw new Error("No site is locked.");
          const context = await researchSiteContext({
            site: { label: lockedSite.label, latitude: lockedSite.latitude, longitude: lockedSite.longitude },
            businessCategoryId,
            actorId: userId,
          });
          currentSiteContext = context;
          return context;
        }),
    }),

    researchDemographics: tool({
      description:
        "Look up demographics for the locked target location. United States pins use the Census Bureau API. Philippine pins load PSA geography, barangay population, income, and wages from the database only (no web pages). Other countries use published web pages. Call whenever the user asks about population or demographics. Reuse a stored result for this pin only when it already has confirmed figures. Figures stay at their published geography and never become catchment customers.",
      inputSchema: z.object({
        focus: z
          .string()
          .trim()
          .max(300)
          .optional()
          .describe("Short note on what the user wants to know, e.g. household income for a café."),
        refresh: z
          .boolean()
          .default(false)
          .describe(
            "True only when the user asks to look this same target location up again. A moved pin is looked up even when this is false.",
          ),
      }),
      execute: async ({ focus, refresh }) =>
        runToolSafely("researchDemographics", async () => {
          if (!lockedSite) throw new Error("No site is locked.");
          if (canReuseDemographicsResearch(currentResearch, lockedSite, refresh)) {
            return currentResearch;
          }
          const research = await researchDemographics({
            site: { label: lockedSite.label, latitude: lockedSite.latitude, longitude: lockedSite.longitude },
            businessCategoryId,
            purchase: operatingModel?.purchase ?? null,
            focus,
            actorId: userId,
            catchmentRadiusMeters: lockedMap?.radiusMeters ?? null,
          });
          currentResearch = research;
          return research;
        }),
    }),

    researchMarketOpportunity: tool({
      description:
        "Look up published demand indicators for the locked site and the selected business. For a hotel this means visitor, tourism, or accommodation figures, not population or competitor counts. Reuse a stored result for this pin unless the user asks to refresh. A failed lookup is not evidence that demand is absent.",
      inputSchema: z.object({
        refresh: z.boolean().default(false),
      }),
      execute: async ({ refresh }) =>
        runToolSafely("researchMarketOpportunity", async () => {
          if (!lockedSite) throw new Error("No site is locked.");
          if (canReuseMarketResearch(currentMarket, lockedSite, refresh)) return currentMarket;
          const research = await researchMarketOpportunity({
            site: { label: lockedSite.label, latitude: lockedSite.latitude, longitude: lockedSite.longitude },
            businessCategoryId,
            purchase: operatingModel?.purchase ?? null,
            actorId: userId,
          });
          currentMarket = research;
          return research;
        }),
    }),

    readSuitability: tool({
      description:
        "Read the location decision brief for the locked site. Call it after assessSite and the research tools when explaining whether the site fits. Use this stance, the findings, and the stated limits of the evidence. Do not invent another stance, and do not turn those limits into tasks for the owner.",
      inputSchema: z.object({}),
      execute: async () =>
        runToolSafely("readSuitability", async () => {
          if (!lockedSite) throw new Error("No site is locked.");
          const suitability = suitabilityFor(lockedSite.latitude, lockedSite.longitude);
          if (!suitability) throw new Error("Run the site assessment before reading suitability.");
          return suitability;
        }),
    }),

    addCitedDevelopment: tool({
      description:
        "Add one nearby development to the outlook from a public page you found with webSearch. The page is fetched and checked: the project name must appear on it, and dates, developer, and status are kept only when the page supports them. Run researchSiteContext first. Never add a project without a source page.",
      inputSchema: z.object({
        name: z.string().trim().min(3).max(160).describe("Project name exactly as written on the page."),
        category: developmentCategorySchema,
        status: developmentStatusSchema.describe(
          "Status the page states. Use unknown when the page does not say. A news page alone cannot support approved or under_construction.",
        ),
        sourceUrl: z.url().max(2_000),
        publisherType: z
          .enum(["official", "developer", "news"])
          .describe("official = government or agency site, developer = the project owner's site, news = press or blogs."),
        developerOrAgency: z.string().trim().max(160).optional(),
        expectedCompletion: z
          .string()
          .trim()
          .max(40)
          .optional()
          .describe("Only if the page states it, e.g. 2028 or Q3 2027."),
        locationQuery: z
          .string()
          .trim()
          .max(200)
          .optional()
          .describe("A specific street address or landmark from the page. Omit if the page names only a city or district."),
      }),
      execute: async (input) =>
        runToolSafely("addCitedDevelopment", async () => {
          if (!lockedSite) throw new Error("No site is locked.");
          if (!currentSiteContext || !isSameSite(currentSiteContext.site, lockedSite)) {
            return {
              context: null,
              added: null,
              adjustments: [],
              rejected: "Run researchSiteContext for this site first.",
            };
          }
          try {
            const result = await addCitedDevelopment(currentSiteContext, input, businessCategoryId);
            currentSiteContext = result.context;
            return { ...result, rejected: null };
          } catch (error) {
            if (!(error instanceof CitationRejectedError)) throw error;
            return { context: currentSiteContext, added: null, adjustments: [], rejected: error.message };
          }
        }),
    }),

    showBarangays: tool({
      description:
        "Draw a circle around the locked Philippine site and mark barangay centers from the stored map. Call this when the user asks to show, list, or map barangays. Do not geocode barangay names. The population is each whole barangay, not people inside the circle.",
      inputSchema: z.object({
        radiusMeters: z.number().int().min(200).max(5_000).default(1_000),
      }),
      execute: async ({ radiusMeters }) =>
        runToolSafely("showBarangays", async () => {
          if (!lockedSite) throw new Error("No site is locked.");
          const center = { latitude: lockedSite.latitude, longitude: lockedSite.longitude };
          const summary = await findBarangaysInCatchment(center, radiusMeters);
          const marked = summary.barangays.slice(0, 40);
          const mapView: MapView = {
            title: "Barangays in the circle",
            center,
            zoom: radiusMeters <= 1_000 ? 14 : 13,
            radiusMeters,
            markers: marked.map((row) => ({
              latitude: row.latitude,
              longitude: row.longitude,
              label: row.name,
              kind: "poi" as const,
              group: "Barangays",
            })),
          };
          return {
            radiusMeters,
            censusYear: summary.censusYear,
            count: summary.count,
            population: summary.population,
            shown: marked.length,
            barangays: marked.map((row) => ({
              name: row.name,
              city: row.city,
              population: row.population,
              distanceMeters: Math.round(row.distanceMeters),
            })),
            mapView: lockedMap ? overlayOnLockedSite(lockedMap, mapView) : mapView,
          };
        }),
    }),

    geocodePlace: tool({
      description:
        "Look up a named place the user asks about. Do not use it for barangays; call showBarangays. Do not use the result to move or replace the locked site pin.",
      inputSchema: z.object({
        query: z.string().trim().min(2).max(200),
        country: countrySchema,
        latitude: z.number().min(-90).max(90).optional(),
        longitude: z.number().min(-180).max(180).optional(),
      }),
      execute: async ({ query, country, latitude, longitude }) =>
        runToolSafely("geocodePlace", async () => {
          const savedCountry = await findProfileSearchCountryCode(userId);
          const proximity =
            latitude !== undefined && longitude !== undefined ? { latitude, longitude } : undefined;
          return {
            query,
            results: await geocodePlace(query, {
              country: country ?? savedCountry ?? undefined,
              proximity,
              limit: 8,
            }),
          };
        }),
    }),

    findNearbyPlaces: tool({
      description:
        "List businesses of a Mapbox category near a point, sorted by distance. Use for competitor and amenity scans.",
      inputSchema: coordinatesSchema.extend({
        category: categorySchema,
        limit: z.number().int().min(1).max(25).default(15),
      }),
      execute: async ({ latitude, longitude, category, limit }) =>
        runToolSafely("findNearbyPlaces", async () => {
          const result = await getPoiProvider().searchCategory(category, { latitude, longitude }, limit);
          return {
            center: { latitude, longitude },
            category,
            places: result.places,
            capped: result.capped,
            countLabel: result.capped ? `At least ${result.places.length} listed` : `${result.places.length} listed`,
          };
        }),
    }),

    showChart: tool({
      description:
        "Draw one bar or line chart in the chat when a comparison of counts or rates is easier to see visually. Use only figures already stated in this reply. One chart per reply.",
      inputSchema: chartSpecSchema,
      execute: async (chart) => runToolSafely("showChart", async () => chart),
    }),

    showOnMap: tool({
      description:
        "Add markers or a travel-time area around the locked site. The site pin and center stay as the user set them. Set isochrone for reachability. Use radiusMeters only for a straight-line distance.",
      inputSchema: mapViewSchema,
      execute: async (view) =>
        runToolSafely("showOnMap", async () => (lockedMap ? overlayOnLockedSite(lockedMap, view) : view)),
    }),

    compareSavedPlaces: tool({
      description:
        "Compare two or three of the user's saved places for this same business. Call when the user asks which saved place is more workable, or to compare saved places. Explain only the headline, differences, and next step. Do not invent a score, a grade, or a difference that is not in the result. If fewer than two places are saved for this business, say so and stop.",
      inputSchema: z.object({
        analysisIds: z
          .array(z.uuid())
          .min(2)
          .max(3)
          .optional()
          .describe("Saved analysis ids to compare. Omit to compare the newest saved places for this business, including the locked site when it is already saved."),
      }),
      execute: async ({ analysisIds }) =>
        runToolSafely("compareSavedPlaces", async () => {
          const saved = await findAnalysesForComparison(userId);
          const templateId = getAnalysisTemplate(businessCategoryId).id;
          const chosen = analysisIds
            ? analysisIds.flatMap((id) => {
                const place = saved.find((row) => row.id === id);
                return place ? [place] : [];
              })
            : selectPlacesToCompare(saved, {
                templateId,
                locked: lockedSite ? { latitude: lockedSite.latitude, longitude: lockedSite.longitude } : null,
              });
          if (analysisIds && chosen.length !== analysisIds.length) {
            return {
              comparison: { ok: false as const, message: "One of those places is no longer saved." },
              mapView: null,
            };
          }
          if (chosen.length < 2) {
            return {
              comparison: {
                ok: false as const,
                message:
                  chosen.length === 1
                    ? "Save one more place for this business, then I can compare them."
                    : "Save two places for this business, then I can compare them.",
              },
              mapView: null,
            };
          }
          const comparison = comparePlaces(chosen);
          if (!comparison.ok) return { comparison, mapView: null };
          const view: MapView = {
            title: "Compared places",
            center: { latitude: chosen[0].latitude, longitude: chosen[0].longitude },
            zoom: 13,
            markers: chosen.map((place) => ({
              latitude: place.latitude,
              longitude: place.longitude,
              label: place.placeName?.trim() || place.title,
              kind: "saved" as const,
              group: "Compared places",
            })),
          };
          return { comparison, mapView: lockedMap ? overlayOnLockedSite(lockedMap, view) : view };
        }),
    }),

    findSavedAnalysesNearby: tool({
      description: "Search the user's saved analyses within a radius of a point.",
      inputSchema: coordinatesSchema.extend({
        radiusMeters: z.number().positive().max(50_000).default(3_000),
      }),
      execute: async ({ latitude, longitude, radiusMeters }) =>
        runToolSafely("findSavedAnalysesNearby", async () => ({
          center: { latitude, longitude },
          radiusMeters,
          analyses: await findAnalysesNearPoint({
            userId,
            latitude,
            longitude,
            radiusMeters,
          }),
        })),
    }),

    saveAnalysis: tool({
      description:
        "Save this chat's location analysis to the user's dashboard. Only call when the user asks to save. Saving again replaces that chat's existing analysis.",
      inputSchema: coordinatesSchema.extend({
        title: z.string().trim().min(2).max(120),
        summary: z.string().max(4_000),
        placeName: z.string().trim().max(200).optional(),
        mapView: mapViewSchema.optional(),
      }),
      execute: async ({ title, summary, placeName, latitude, longitude, mapView }) =>
        runToolSafely("saveAnalysis", async () => {
          const chat = await findChatForUser(chatId, userId);
          if (!chat) {
            throw new Error("Chat is not available for this user.");
          }
          const assessment =
            currentAssessment && isSameSite(currentAssessment.site, { latitude, longitude })
              ? currentAssessment
              : null;
          const siteContext =
            currentSiteContext && isSameSite(currentSiteContext.site, { latitude, longitude })
              ? currentSiteContext
              : null;
          const researchContext =
            currentResearch && isSameSite(currentResearch.site, { latitude, longitude })
              ? currentResearch
              : null;
          const marketContext =
            currentMarket && isSameSite(currentMarket.site, { latitude, longitude }) ? currentMarket : null;
          const analysis = await createAnalysis({
            userId,
            chatId,
            title,
            summary,
            placeName: placeName ?? null,
            latitude,
            longitude,
            mapState: mapView ?? null,
            assessment,
            siteContext,
            researchContext,
            marketContext,
          });
          await recordAudit({
            action: analysis.overwritten ? "analysis.updated" : "analysis.created",
            actorId: userId,
            resourceType: "analysis",
            resourceId: analysis.id,
            metadata: { chatId },
          });
          return {
            id: analysis.id,
            title: analysis.title,
            url: `/dashboard/analyses/${analysis.id}`,
            overwritten: analysis.overwritten,
          };
        }),
    }),
  };

  return {
    ...tools,
    webSearch: tool({
      description:
        "Search the public web for a project page to cite with addCitedDevelopment. Not for demographic statistics; use researchDemographics for those. Use one short query about the locked place or its city. Call at most twice in a reply.",
      inputSchema: z.object({
        query: z.string().trim().min(2).max(128),
      }),
      execute: async ({ query }) =>
        runToolSafely("webSearch", () => searchWeb(query, { actorId: userId, source: "chat" })),
    }),
  };
}

export type SiteDecideTools = ReturnType<typeof createSiteDecideTools>;
