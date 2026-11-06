import "server-only";

import type { PurchaseChannel } from "@/lib/assessment/operating-model";
import type { AreaGeometry } from "@/lib/assessment/geometry";
import {
  buildAssessment,
  TRAVEL_MINUTES,
  type GroupInput,
  type RawSearch,
} from "@/lib/assessment/methodology";
import type { SiteAssessment } from "@/lib/assessment/schema";
import { getAnalysisTemplate, transitCategories } from "@/lib/assessment/templates";
import { recordApp } from "@/lib/logging/record";
import type { IsochroneProfile } from "@/lib/map/schema";
import { fetchIsochrone } from "@/lib/mapbox/isochrone";
import { cached, pointKey } from "@/lib/poi/cache";
import { getPoiProvider } from "@/lib/poi/provider";

const ISOCHRONE_CACHE_TTL_MS = 30 * 60 * 1000;
const MAX_CONCURRENT_REQUESTS = 4;

const TRAVEL_SOURCE = {
  id: "mapbox-isochrone",
  provider: "Mapbox Isochrone API",
  url: "https://docs.mapbox.com/api/navigation/isochrone/",
  coverage: "Road and path network around the site.",
  limitation: "Uses typical travel conditions, not live traffic. Walking areas do not account for safety or comfort.",
};

export type AssessSiteInput = {
  site: SiteAssessment["site"];
  businessCategoryId: string | null;
  purchase?: PurchaseChannel | null;
  travelProfiles: IsochroneProfile[];
  actorId?: string;
};

/** Fetch every input the methodology needs for one site, then score it. */
export async function computeSiteAssessment(input: AssessSiteInput): Promise<SiteAssessment> {
  const template = getAnalysisTemplate(input.businessCategoryId);
  const provider = getPoiProvider();
  const center = { latitude: input.site.latitude, longitude: input.site.longitude };

  const run = limitConcurrency(MAX_CONCURRENT_REQUESTS);

  const search = async (categoryId: string): Promise<RawSearch | null> => {
    try {
      return await run(() => provider.searchCategory(categoryId, center, provider.maxResults));
    } catch (error) {
      await recordApp({
        level: "warn",
        service: "assessment",
        error,
        actorId: input.actorId,
        metadata: { operation: "poi", categoryId },
      });
      return null;
    }
  };

  const group = async (
    key: string,
    label: string,
    role: GroupInput["role"],
    categoryIds: string[],
  ): Promise<GroupInput> => ({
    key,
    label,
    role,
    categoryIds,
    results: await Promise.all(categoryIds.map(search)),
  });

  const isochrone = async (profile: IsochroneProfile) => {
    try {
      const collection = await run(() =>
        cached(
          `iso:${profile}:${TRAVEL_MINUTES}:${pointKey(center.latitude, center.longitude)}`,
          ISOCHRONE_CACHE_TTL_MS,
          () => fetchIsochrone(center, profile, [TRAVEL_MINUTES]),
        ),
      );
      const geometry: AreaGeometry | null = collection.features[0]?.geometry ?? null;
      return { profile, geometry };
    } catch (error) {
      await recordApp({
        level: "warn",
        service: "assessment",
        error,
        actorId: input.actorId,
        metadata: { operation: "isochrone", profile },
      });
      return { profile, geometry: null };
    }
  };

  const directLabel = template.direct.length === 1 ? template.direct[0].label : capitalize(template.plural);
  const transit = transitCategories();

  const [direct, indirect, demand, transitGroup, isochrones] = await Promise.all([
    group("direct", directLabel, "direct", template.direct.map((category) => category.id)),
    Promise.all(
      template.indirect.map((category) => group(category.id, category.label, "indirect", [category.id])),
    ),
    Promise.all(
      template.demand.map((generator) => group(generator.id, generator.label, "demand", [generator.id])),
    ),
    group("transit", "Transit stops", "transit", transit.map((category) => category.id)),
    Promise.all([...new Set(input.travelProfiles)].map(isochrone)),
  ]);

  return buildAssessment({
    template,
    site: input.site,
    computedAt: new Date().toISOString(),
    direct,
    indirect,
    demand,
    transit: transitGroup,
    isochrones,
    poiSource: provider.source,
    travelSource: TRAVEL_SOURCE,
    purchase: input.purchase,
  });
}

/** Mapbox answers bursts of parallel requests with 429s. */
function limitConcurrency(max: number) {
  let active = 0;
  const queue: (() => void)[] = [];
  return async function run<T>(task: () => Promise<T>): Promise<T> {
    if (active >= max) await new Promise<void>((resolve) => queue.push(resolve));
    active++;
    try {
      return await task();
    } finally {
      active--;
      queue.shift()?.();
    }
  };
}

function capitalize(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}
