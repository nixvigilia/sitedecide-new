"use server";

import { z } from "zod";

import { getSessionUser, requireUser } from "@/lib/auth";
import { findProfileSearchCountryCode } from "@/lib/data/user";
import { readRequestContext } from "@/lib/logging/context";
import { recordApp } from "@/lib/logging/record";
import { formatMapboxCategoryLabel, resolveBusinessCategoryId } from "@/lib/map/categories";
import { findBarangaysInCatchment } from "@/lib/data/barangay";
import { coordinatesSchema, isochroneProfileSchema } from "@/lib/map/schema";
import { getPoiProvider, type PoiPlace } from "@/lib/poi/provider";
import { fetchIsochrone, type IsochroneFeatureCollection } from "@/lib/mapbox/isochrone";
import {
  isGeocodedPlace,
  type PlaceSearchHit,
  type SearchBoxPlaceSuggestion,
} from "@/lib/map/place-search-hit";
import {
  geocodeAddress,
  retrieveSearchBoxPlace,
  suggestSearchBox,
  reverseGeocode,
  type GeocodeResult,
} from "@/lib/mapbox/search";
import { normalizeCountryCode, type IsoCountryCode } from "@/lib/map/countries";
import { allowPublicMapSearch } from "@/lib/security/public-search-limit";
import { authorizePublicAddressSearch } from "@/lib/security/turnstile";
import { getRedis } from "@/lib/upstash/redis";

const SUGGEST_CACHE_TTL_SECONDS = 5 * 60;
const suggestMemory = new Map<
  string,
  { at: number; places: PlaceSearchHit[]; source: "search" | "address" }
>();

async function readSuggestCache(key: string) {
  const redis = getRedis();
  if (redis) {
    return redis.get<{ places: PlaceSearchHit[]; source: "search" | "address" }>(`suggest:${key}`);
  }
  const hit = suggestMemory.get(key);
  if (!hit || Date.now() - hit.at > SUGGEST_CACHE_TTL_SECONDS * 1000) return null;
  return hit;
}

async function writeSuggestCache(key: string, places: PlaceSearchHit[], source: "search" | "address") {
  const redis = getRedis();
  if (redis) {
    await redis.set(`suggest:${key}`, { places, source }, { ex: SUGGEST_CACHE_TTL_SECONDS });
    return;
  }
  suggestMemory.set(key, { at: Date.now(), places, source });
}

const contoursSchema = z.array(z.number().int().min(1).max(60)).min(1).max(4);

function uniquePlaces(places: GeocodeResult[]) {
  const seen = new Set<string>();
  return places.filter((place) => {
    const key = `${place.name}|${place.latitude.toFixed(5)}|${place.longitude.toFixed(5)}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function uniqueSearchHits(hits: PlaceSearchHit[]) {
  const seen = new Set<string>();
  return hits.filter((hit) => {
    const key = isGeocodedPlace(hit)
      ? `${hit.name}|${hit.latitude.toFixed(5)}|${hit.longitude.toFixed(5)}`
      : `searchbox:${hit.mapboxId}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function toSearchBoxHits(
  sessionToken: string,
  suggestions: { name: string; mapboxId: string }[],
): SearchBoxPlaceSuggestion[] {
  return suggestions.map((item) => ({
    kind: "searchbox" as const,
    name: item.name,
    fullAddress: null,
    mapboxId: item.mapboxId,
    sessionToken,
  }));
}

const searchPlacesSchema = z.object({
  query: z.string().trim().min(2).max(200),
  proximity: coordinatesSchema.optional(),
  country: z.string().trim().length(2).optional(),
  sessionToken: z.string().uuid().optional(),
});

const resolveSearchBoxSchema = z.object({
  mapboxId: z.string().trim().min(1).max(256),
  sessionToken: z.string().uuid(),
  fallbackName: z.string().trim().min(1).max(200),
});

export type SearchPlacesResult =
  | { ok: true; places: PlaceSearchHit[]; source: "search" | "address" }
  | { ok: false; message: string; reason?: "rate_limited" | "challenge" };

/**
 * Public address suggestions for the home page. Unlike `searchPlaces`, this
 * needs no account because it only forwards the typed text to Mapbox.
 */
function publicSearchFailure() {
  return "Search failed. Try again in a moment.";
}

export async function suggestAddresses(
  query: string,
  country?: string,
  turnstileToken?: string,
  sessionToken?: string,
): Promise<SearchPlacesResult> {
  try {
    const parsed = searchPlacesSchema.safeParse({ query, country, sessionToken });
    if (!parsed.success) {
      return { ok: false, message: "Enter at least two characters to search." };
    }
    if (parsed.data.query.length < 3) {
      return { ok: false, message: "Enter at least three characters to search." };
    }
    const countryCode = parsed.data.country ? normalizeCountryCode(parsed.data.country) : null;
    if (parsed.data.country && !countryCode) {
      return { ok: false, message: "Choose a country to search." };
    }

    if (!(await authorizePublicAddressSearch(turnstileToken))) {
      return { ok: false, reason: "challenge", message: "Confirm you are not a robot, then search again." };
    }

    const cacheKey = `${countryCode ?? "*"}:${parsed.data.query.toLowerCase()}`;
    let cached: Awaited<ReturnType<typeof readSuggestCache>> = null;
    try {
      cached = await readSuggestCache(cacheKey);
    } catch {
      cached = null;
    }
    if (cached) return { ok: true, places: cached.places, source: cached.source };

    const { ipAddress } = await readRequestContext();
    let allowed = true;
    try {
      allowed = await allowPublicMapSearch(ipAddress, "suggest");
    } catch {
      allowed = true;
    }
    if (!allowed) {
      return { ok: false, reason: "rate_limited", message: "Too many searches. Try again in a moment." };
    }

    const narrowed = countryCode ?? undefined;
    let hits: PlaceSearchHit[] = [];
    let source: "search" | "address" = "search";
    try {
      const { sessionToken: boxSession, suggestions } = await suggestSearchBox(parsed.data.query, {
        limit: 5,
        country: narrowed,
        sessionToken: parsed.data.sessionToken,
      });
      hits = toSearchBoxHits(boxSession, suggestions);
    } catch {
      hits = [];
    }
    if (hits.length === 0) {
      source = "address";
      hits = await geocodeAddress(parsed.data.query, { limit: 5, country: narrowed });
    }
    const merged = uniqueSearchHits(hits).slice(0, 8);
    try {
      await writeSuggestCache(cacheKey, merged, source);
    } catch {
      // A cache write must not hide results that Mapbox already returned.
    }
    return { ok: true, places: merged, source };
  } catch (error) {
    await recordApp({
      level: "error",
      service: "mapbox",
      error,
      metadata: { operation: "suggest" },
    });
    return { ok: false, message: publicSearchFailure() };
  }
}

export async function searchPlaces(
  input:
    | string
    | {
        query: string;
        proximity?: { latitude: number; longitude: number };
        country?: string;
        sessionToken?: string;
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
  if (parsed.data.query.length < 3) {
    return { ok: false, message: "Enter at least three characters to search." };
  }

  const fromClient = parsed.data.country
    ? normalizeCountryCode(parsed.data.country)
    : null;
  const fromProfile = await findProfileSearchCountryCode(user.id);
  const country: IsoCountryCode | undefined = fromClient ?? fromProfile ?? undefined;

  try {
    const { sessionToken: boxSession, suggestions } = await suggestSearchBox(parsed.data.query, {
      limit: 8,
      country,
      proximity: parsed.data.proximity,
      sessionToken: parsed.data.sessionToken,
    });
    const hits = toSearchBoxHits(boxSession, suggestions);
    if (hits.length > 0) {
      return { ok: true, places: hits, source: "search" };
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

/** Finish a Search Box session when the user picks a suggest row (one retrieve). */
export async function resolveSearchBoxSuggestion(
  mapboxId: string,
  sessionToken: string,
  fallbackName: string,
  turnstileToken?: string,
): Promise<{ ok: true; place: GeocodeResult } | { ok: false; message: string }> {
  const parsed = resolveSearchBoxSchema.safeParse({ mapboxId, sessionToken, fallbackName });
  if (!parsed.success) {
    return { ok: false, message: "That suggestion is no longer valid. Search again." };
  }

  const user = await getSessionUser();
  if (!user && !(await authorizePublicAddressSearch(turnstileToken))) {
    return { ok: false, message: "Confirm you are not a robot, then search again." };
  }

  try {
    const place = await retrieveSearchBoxPlace(
      parsed.data.mapboxId,
      parsed.data.sessionToken,
      parsed.data.fallbackName,
    );
    if (!place) return { ok: false, message: "Could not load that place. Try another result." };
    return { ok: true, place };
  } catch (error) {
    await recordApp({
      level: "error",
      service: "mapbox",
      error,
      actorId: user?.id,
      metadata: { operation: "searchbox-retrieve" },
    });
    return { ok: false, message: "Could not load that place. Try another result." };
  }
}

/** Address at a pin the visitor dropped on the public home-page map. */
export async function describeDroppedPin(
  point: {
    latitude: number;
    longitude: number;
  },
  turnstileToken?: string,
): Promise<{ ok: true; place: GeocodeResult } | { ok: false; message: string }> {
  const parsed = coordinatesSchema.safeParse(point);
  if (!parsed.success) return { ok: false, message: "That point is not on the map." };
  if (!(await authorizePublicAddressSearch(turnstileToken))) {
    return { ok: false, message: "Confirm you are not a robot, then pin the map." };
  }

  const { ipAddress } = await readRequestContext();
  if (!(await allowPublicMapSearch(ipAddress, "pin"))) {
    return { ok: false, message: "Too many pin lookups. Try again in a moment." };
  }

  try {
    const place = await reverseGeocode(parsed.data);
    if (place) return { ok: true, place };
    return {
      ok: true,
      place: {
        latitude: parsed.data.latitude,
        longitude: parsed.data.longitude,
        name: "Pinned location",
        fullAddress: null,
        featureType: "pin",
      },
    };
  } catch (error) {
    await recordApp({
      level: "error",
      service: "mapbox",
      error,
      metadata: { operation: "suggest-reverse" },
    });
    return { ok: false, message: "Could not look up that pin." };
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

const catchmentSchema = coordinatesSchema.extend({
  radiusMeters: z.number().positive().max(50_000),
});

export async function loadBarangaysInCatchment(input: {
  latitude: number;
  longitude: number;
  radiusMeters: number;
}) {
  const user = await requireUser();
  const parsed = catchmentSchema.safeParse(input);
  if (!parsed.success) return null;
  try {
    return await findBarangaysInCatchment(
      { latitude: parsed.data.latitude, longitude: parsed.data.longitude },
      parsed.data.radiusMeters,
    );
  } catch (error) {
    await recordApp({
      level: "error",
      service: "barangays",
      error,
      actorId: user.id,
      metadata: { operation: "barangay-catchment" },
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
