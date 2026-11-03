import "server-only";

import type { Coordinates } from "@/lib/map/schema";
import { cached, pointKey } from "@/lib/poi/cache";
import { mapboxPoiProvider } from "@/lib/poi/mapbox";

export type PoiPlace = Coordinates & {
  name: string;
  address: string | null;
  distanceMeters: number;
};

export type PoiSearchResult = {
  places: PoiPlace[];
  /** True when the provider returned its maximum, so more places exist than were listed. */
  capped: boolean;
};

export type PoiSourceInfo = {
  id: string;
  provider: string;
  url: string;
  coverage: string;
  limitation: string;
};

/** Anything that can list places of a category around a point, nearest first. */
export type PoiProvider = {
  source: PoiSourceInfo;
  maxResults: number;
  searchCategory(categoryId: string, center: Coordinates, limit: number): Promise<PoiSearchResult>;
};

const POI_CACHE_TTL_MS = 30 * 60 * 1000;

export function getPoiProvider(): PoiProvider {
  const provider = mapboxPoiProvider;
  return {
    ...provider,
    searchCategory(categoryId, center, limit) {
      const capped = Math.min(limit, provider.maxResults);
      return cached(
        `poi:${provider.source.id}:${categoryId}:${pointKey(center.latitude, center.longitude)}:${capped}`,
        POI_CACHE_TTL_MS,
        () => provider.searchCategory(categoryId, center, capped),
      );
    },
  };
}
