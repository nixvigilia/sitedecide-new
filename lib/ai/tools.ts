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
import { coordinatesSchema, mapViewSchema, overlayOnLockedSite, type MapView } from "@/lib/map/schema";
import { geocodePlace, searchCategoryNear } from "@/lib/mapbox/search";

type ToolContext = { userId: string; chatId: string; lockedMap: MapView | null };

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

export function createSiteDecideTools({ userId, chatId, lockedMap }: ToolContext) {
  const tools = {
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
        runToolSafely("findNearbyPlaces", async () => ({
          center: { latitude, longitude },
          category,
          places: await searchCategoryNear(category, { latitude, longitude }, limit),
        })),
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
          const analysis = await createAnalysis({
            userId,
            chatId,
            title,
            summary,
            placeName: placeName ?? null,
            latitude,
            longitude,
            mapState: mapView ?? null,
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
