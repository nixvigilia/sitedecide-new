"use server";

import { z } from "zod";

import { requireUser } from "@/lib/auth";
import { findProfileSearchCountryCode } from "@/lib/data/user";
import { recordApp } from "@/lib/logging/record";
import { formatMapboxCategoryLabel, resolveBusinessCategoryId } from "@/lib/map/categories";
import { coordinatesSchema, isochroneProfileSchema } from "@/lib/map/schema";
import { getPoiProvider, type PoiPlace } from "@/lib/poi/provider";
import { fetchIsochrone, type IsochroneFeatureCollection } from "@/lib/mapbox/isochrone";
import { geocodeAddress, geocodePlace, reverseGeocode, type GeocodeResult } from "@/lib/mapbox/search";
import { normalizeCountryCode, type IsoCountryCode } from "@/lib/map/countries";

const contoursSchema = z.array(z.number().int().min(1).max(60)).min(1).max(4);

const searchPlacesSchema = z.object({
  query: z.string().trim().min(2).max(200),
  proximity: coordinatesSchema.optional(),
  country: z.string().trim().length(2).optional(),
});

export type SearchPlacesResult =
  | { ok: true; places: GeocodeResult[]; source: "search" | "address" }
  | { ok: false; message: string };

export async function searchPlaces(
  input:
    | string
    | {
        query: string;
        proximity?: { latitude: number; longitude: number };
        country?: string;
      },
): Promise<SearchPlacesResult> {
  const user = await requireUser();
  const parsed =
    typeof input === "string"
      ? searchPlacesSchema.safeParse({ query: input })
      : searchPlacesSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: "Enter at least two characters to search." };
  }

  const fromClient = parsed.data.country
    ? normalizeCountryCode(parsed.data.country)
    : null;
  const fromProfile = await findProfileSearchCountryCode(user.id);
  const country: IsoCountryCode | undefined = fromClient ?? fromProfile ?? undefined;

  try {
    const places = await geocodePlace(parsed.data.query, {
      limit: 8,
      country,
      proximity: parsed.data.proximity,
    });
    if (places.length > 0) {
      return { ok: true, places, source: "search" };
    }

    const addresses = await geocodeAddress(parsed.data.query, {
      limit: 5,
      country,
      proximity: parsed.data.proximity,
    });
    return { ok: true, places: addresses, source: "address" };
  } catch (error) {
    await recordApp({
      level: "error",
      service: "mapbox",
      error,
      actorId: user.id,
      metadata: { operation: "search" },
    });
    const detail = error instanceof Error ? error.message : "Unknown error";
    return {
      ok: false,
      message:
        detail.includes("403") || detail.includes("Forbidden")
          ? "Place search is not configured. The server Mapbox token needs Geocoding and Search Box access."
          : "Search failed. Try again in a moment.",
    };
  }
}

export async function lookupPlace(point: { latitude: number; longitude: number }) {
  const user = await requireUser();
  const parsed = coordinatesSchema.safeParse(point);
  if (!parsed.success) return null;
  try {
    return await reverseGeocode(parsed.data);
  } catch (error) {
    await recordApp({
      level: "error",
      service: "mapbox",
      error,
      actorId: user.id,
      metadata: { operation: "reverse" },
    });
    return null;
  }
}

export async function loadIsochrone(input: {
  latitude: number;
  longitude: number;
  profile: "driving" | "walking" | "cycling";
  contoursMinutes: number[];
}): Promise<IsochroneFeatureCollection | null> {
  const user = await requireUser();
  const parsed = coordinatesSchema
    .extend({
      profile: isochroneProfileSchema,
      contoursMinutes: contoursSchema,
    })
    .safeParse(input);
  if (!parsed.success) return null;
  const { latitude, longitude, profile, contoursMinutes } = parsed.data;
  try {
    return await fetchIsochrone({ latitude, longitude }, profile, contoursMinutes);
  } catch (error) {
    await recordApp({
      level: "error",
      service: "mapbox",
      error,
      actorId: user.id,
      metadata: { operation: "isochrone" },
    });
    return null;
  }
}

const nearbyEstablishmentsSchema = coordinatesSchema.extend({
  category: z.string().trim().min(2).max(60),
});

export type NearbyEstablishmentsResult =
  | { ok: true; category: string; label: string; places: PoiPlace[] }
  | { ok: false; message: string };

/** Same category listing the chat uses for nearby establishments, centered on the locked site. */
export async function searchNearbyEstablishments(input: {
  latitude: number;
  longitude: number;
  category: string;
}): Promise<NearbyEstablishmentsResult> {
  const user = await requireUser();
  const parsed = nearbyEstablishmentsSchema.safeParse(input);
  const category = parsed.success ? resolveBusinessCategoryId(parsed.data.category) : null;
  if (!parsed.success || !category) {
    return { ok: false, message: "Choose a place category." };
  }

  try {
    const result = await getPoiProvider().searchCategory(
      category,
      { latitude: parsed.data.latitude, longitude: parsed.data.longitude },
      15,
    );
    return {
      ok: true,
      category,
      label: formatMapboxCategoryLabel(category),
      places: result.places,
    };
  } catch (error) {
    await recordApp({
      level: "error",
      service: "mapbox",
      error,
      actorId: user.id,
      metadata: { operation: "nearby-category" },
    });
    return { ok: false, message: "Could not load nearby places. Try again in a moment." };
  }
}
