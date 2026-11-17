import "server-only";

import type { Coordinates } from "@/lib/map/schema";

const MAPBOX_API = "https://api.mapbox.com";

function getMapboxToken() {
  const serverToken = process.env.MAPBOX_ACCESS_TOKEN;
  if (serverToken) return serverToken;

  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "MAPBOX_ACCESS_TOKEN must be set in production for geocoding, search, and isochrones.",
    );
  }

  const publicToken = process.env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN;
  if (publicToken) return publicToken;

  throw new Error(
    "Set MAPBOX_ACCESS_TOKEN (server) or NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN (local dev fallback).",
  );
}

export async function mapboxGet<T>(
  path: string,
  params: Record<string, string>,
  timeoutMs = 10_000,
) {
  const url = new URL(path, MAPBOX_API);
  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, value);
  }
  url.searchParams.set("access_token", getMapboxToken());

  const response = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
  if (!response.ok) {
    if (response.status === 403) {
      throw new Error(
        "Mapbox rejected the request (403). Enable Geocoding and Search Box scopes on MAPBOX_ACCESS_TOKEN.",
      );
    }
    throw new Error(`Mapbox request failed with status ${response.status}.`);
  }
  return (await response.json()) as T;
}

type GeoJsonFeature = {
  geometry: { coordinates: [number, number] };
  properties: Record<string, unknown>;
};

export type GeocodeResult = Coordinates & {
  name: string;
  fullAddress: string | null;
  featureType: string | null;
};

export type PlaceSearchOptions = {
  country?: string;
  limit?: number;
  proximity?: Coordinates;
  /** Reuse one Mapbox Search Box session across suggest calls while the user types. */
  sessionToken?: string;
};

function searchBoxSessionToken(options: PlaceSearchOptions) {
  return options.sessionToken?.trim() || crypto.randomUUID();
}

export type SearchBoxSuggestHit = {
  name: string;
  mapboxId: string;
};

/** Search Box suggest only — one billable session step per call. */
export async function suggestSearchBox(
  query: string,
  options: PlaceSearchOptions = {},
): Promise<{ sessionToken: string; suggestions: SearchBoxSuggestHit[] }> {
  const sessionToken = searchBoxSessionToken(options);
  const limit = options.limit ?? 5;
  const params: Record<string, string> = {
    q: query,
    limit: String(limit),
    session_token: sessionToken,
  };
  if (options.country) params.country = options.country.toLowerCase();
  if (options.proximity) {
    params.proximity = `${options.proximity.longitude},${options.proximity.latitude}`;
  }

  const data = await mapboxGet<{ suggestions?: SearchBoxSuggestion[] }>(
    "/search/searchbox/v1/suggest",
    params,
  );
  const suggestions = (data.suggestions ?? [])
    .filter((item) => item.mapbox_id)
    .slice(0, limit)
    .map((item) => ({
      name: item.name?.trim() || query,
      mapboxId: item.mapbox_id!,
    }));
  return { sessionToken, suggestions };
}

/** Search Box retrieve — ends the session when the user picks a suggestion. */
export async function retrieveSearchBoxPlace(
  mapboxId: string,
  sessionToken: string,
  fallbackName: string,
): Promise<GeocodeResult | null> {
  try {
    const detail = await mapboxGet<{ features?: GeoJsonFeature[] }>(
      `/search/searchbox/v1/retrieve/${encodeURIComponent(mapboxId)}`,
      { session_token: sessionToken },
    );
    const feature = detail.features?.[0];
    return feature ? toGeocodeResult(feature, fallbackName) : null;
  } catch {
    return null;
  }
}

export async function reverseGeocode(point: Coordinates): Promise<GeocodeResult | null> {
  const data = await mapboxGet<{ features: GeoJsonFeature[] }>("/search/geocode/v6/reverse", {
    longitude: String(point.longitude),
    latitude: String(point.latitude),
    limit: "1",
  });
  return data.features[0] ? toGeocodeResult(data.features[0], "Dropped pin") : null;
}

export type AdminArea = {
  countryCode: string | null;
  country: string | null;
  /** Most specific first: district, place, region. */
  names: string[];
  label: string | null;
};

/** Country and administrative names around a point, for routing to country data providers. */
export async function reverseGeocodeAdmin(point: Coordinates): Promise<AdminArea | null> {
  const data = await mapboxGet<{ features: GeoJsonFeature[] }>("/search/geocode/v6/reverse", {
    longitude: String(point.longitude),
    latitude: String(point.latitude),
    limit: "1",
  });
  const feature = data.features[0];
  if (!feature) return null;
  const context = (feature.properties.context ?? {}) as Record<string, { name?: unknown; country_code?: unknown }>;
  const name = (key: string) => (typeof context[key]?.name === "string" ? (context[key].name as string) : null);
  const country = name("country");
  const countryCode =
    typeof context.country?.country_code === "string" ? context.country.country_code.toUpperCase() : null;
  const names = [name("locality"), name("district"), name("place"), name("region")].filter(
    (value): value is string => !!value,
  );
  return {
    countryCode,
    country,
    names: [...new Set(names)],
    label: [name("place"), name("region"), country].filter(Boolean).join(", ") || null,
  };
}

type SearchBoxSuggestion = {
  name?: string;
  mapbox_id?: string;
};

/**
 * Search Box suggest, then retrieve each hit. For server one-shots (preview, tools)
 * where coordinates are needed immediately.
 */
export async function geocodePlace(
  query: string,
  options: PlaceSearchOptions = {},
): Promise<GeocodeResult[]> {
  const { sessionToken, suggestions } = await suggestSearchBox(query, options);
  const retrieved = await Promise.all(
    suggestions.map((suggestion) =>
      retrieveSearchBoxPlace(suggestion.mapboxId, sessionToken, suggestion.name || query),
    ),
  );
  return retrieved.filter((place): place is GeocodeResult => place != null);
}

/**
 * Geocoding v6 forward. Used when Search Box returns nothing: addresses,
 * postal codes, neighborhoods, and coordinates.
 */
export async function geocodeAddress(
  query: string,
  options: PlaceSearchOptions = {},
): Promise<GeocodeResult[]> {
  const params: Record<string, string> = {
    q: query,
    limit: String(options.limit ?? 5),
    autocomplete: "true",
  };
  if (options.country) params.country = options.country.toLowerCase();
  if (options.proximity) {
    params.proximity = `${options.proximity.longitude},${options.proximity.latitude}`;
  }

  const data = await mapboxGet<{ features: GeoJsonFeature[] }>(
    "/search/geocode/v6/forward",
    params,
  );

  return data.features.map((feature) => toGeocodeResult(feature, query));
}

function toGeocodeResult(feature: GeoJsonFeature, fallbackName: string): GeocodeResult {
  const [longitude, latitude] = feature.geometry.coordinates;
  const props = feature.properties;
  const address =
    typeof props.full_address === "string"
      ? props.full_address
      : typeof props.place_formatted === "string"
        ? props.place_formatted
        : typeof props.address === "string"
          ? props.address
          : null;
  return {
    latitude,
    longitude,
    name: String(props.name ?? address ?? fallbackName),
    fullAddress: address,
    featureType: typeof props.feature_type === "string" ? props.feature_type : null,
  };
}

export type NearbyPlace = Coordinates & {
  name: string;
  address: string | null;
  distanceMeters: number;
};

/** Mapbox Search Box category search around a point (e.g. "cafe", "gym"). */
export async function searchCategoryNear(
  category: string,
  center: Coordinates,
  limit = 15,
): Promise<NearbyPlace[]> {
  const data = await mapboxGet<{ features: GeoJsonFeature[] }>(
    `/search/searchbox/v1/category/${encodeURIComponent(category)}`,
    {
      proximity: `${center.longitude},${center.latitude}`,
      limit: String(limit),
    },
  );

  return data.features
    .map((feature) => {
      const [longitude, latitude] = feature.geometry.coordinates;
      const props = feature.properties;
      return {
        latitude,
        longitude,
        name: String(props.name ?? "Unnamed place"),
        address:
          typeof props.full_address === "string"
            ? props.full_address
            : typeof props.address === "string"
              ? props.address
              : null,
        distanceMeters: Math.round(
          haversineMeters(center, { latitude, longitude }),
        ),
      };
    })
    .sort((a, b) => a.distanceMeters - b.distanceMeters);
}

export function haversineMeters(a: Coordinates, b: Coordinates) {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const earthRadius = 6_371_000;
  const dLat = toRad(b.latitude - a.latitude);
  const dLng = toRad(b.longitude - a.longitude);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.latitude)) *
      Math.cos(toRad(b.latitude)) *
      Math.sin(dLng / 2) ** 2;
  return 2 * earthRadius * Math.asin(Math.sqrt(h));
}
