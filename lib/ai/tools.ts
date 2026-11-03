import "server-only";

import { tool } from "ai";
import { z } from "zod";

import { runToolSafely } from "@/lib/ai/tool-errors";
import { searchWeb } from "@/lib/ai/web-search";
import { findChatForUser } from "@/lib/data/chat";
import {
  createAnalysis,
  findAnalysesNearPoint,
} from "@/lib/data/analysis";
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
import { computeSiteAssessment } from "@/lib/assessment/engine";
import { isSameSite } from "@/lib/assessment/from-messages";
import type { SiteAssessment } from "@/lib/assessment/schema";

type ToolContext = {
  userId: string;
  chatId: string;
  lockedMap: MapView | null;
  businessCategoryId: string | null;
  /** Latest assessment of the locked site from earlier turns, attached on save. */
  previousAssessment: SiteAssessment | null;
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
  previousAssessment,
}: ToolContext) {
  const lockedSite = lockedMap?.markers.find((marker) => marker.kind === "site") ?? null;
  let currentAssessment = previousAssessment;

  const tools = {
    assessSite: tool({
      description:
        "Score the locked site for the user's business type: competition, accessibility, nearby amenities, and which dimensions lack data. Uses the locked site only. Call once before answering a guided analysis or a question about whether the site fits.",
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
            travelProfiles,
            actorId: userId,
          });
          currentAssessment = assessment;
          return assessment;
        }),
    }),

    geocodePlace: tool({
      description:
        "Look up a named place the user asks about. Do not use the result to move or replace the locked site pin.",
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
        "Save a location analysis to the user's dashboard. Only call when the user asks to save.",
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
          });
          await recordAudit({
            action: "analysis.created",
            actorId: userId,
            resourceType: "analysis",
            resourceId: analysis.id,
            metadata: { chatId },
          });
          return {
            id: analysis.id,
            title: analysis.title,
            url: `/dashboard/analyses/${analysis.id}`,
          };
        }),
    }),
  };

  return {
    ...tools,
    webSearch: tool({
      description:
        "Search the public web once for published statistics or other cited facts. Use one short query about the locked place or its city. Call at most twice in a reply, then answer from those results.",
      inputSchema: z.object({
        query: z.string().trim().min(2).max(128),
      }),
      execute: async ({ query }) => runToolSafely("webSearch", () => searchWeb(query)),
    }),
  };
}

export type SiteDecideTools = ReturnType<typeof createSiteDecideTools>;
