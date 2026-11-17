import type { GeocodeResult } from "@/lib/mapbox/search";

/** Search Box suggest row — coordinates loaded on select via retrieve. */
export type SearchBoxPlaceSuggestion = {
  kind: "searchbox";
  name: string;
  fullAddress: string | null;
  mapboxId: string;
  sessionToken: string;
};

export type PlaceSearchHit = GeocodeResult | SearchBoxPlaceSuggestion;

export function isGeocodedPlace(hit: PlaceSearchHit): hit is GeocodeResult {
  return !("kind" in hit);
}

export function placeResultKey(hit: PlaceSearchHit, index: number): string {
  if (isGeocodedPlace(hit)) {
    return `${hit.latitude.toFixed(5)}-${hit.longitude.toFixed(5)}-${hit.name}`;
  }
  return `sb-${hit.mapboxId}-${index}`;
}