import "server-only";

import { searchCategoryNear } from "@/lib/mapbox/search";
import type { PoiProvider } from "@/lib/poi/provider";

const MAPBOX_CATEGORY_MAX = 25;

export const mapboxPoiProvider: PoiProvider = {
  source: {
    id: "mapbox-search",
    provider: "Mapbox Search Box API (category search)",
    url: "https://docs.mapbox.com/api/search/search-box/",
    coverage: "Businesses listed in Mapbox. Coverage varies by country and city, and new or informal businesses may be missing.",
    limitation: `At most ${MAPBOX_CATEGORY_MAX} places per category request, nearest first.`,
  },
  maxResults: MAPBOX_CATEGORY_MAX,
  async searchCategory(categoryId, center, limit) {
    const places = await searchCategoryNear(categoryId, center, limit);
    return { places, capped: places.length >= limit };
  },
};
