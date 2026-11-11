import "server-only";

import { getAnalysisTemplate } from "@/lib/assessment/templates";
import { hasDeepSeekSearch, searchWeb } from "@/lib/ai/web-search";
import type { AdminArea } from "@/lib/mapbox/search";
import {
  businessRelevance,
  classifyOutlook,
  confidenceForTier,
  isGovernmentHost,
} from "@/lib/site-context/developments";
import type { ContextGap, ContextSource, Development, DevelopmentCategory } from "@/lib/site-context/schema";
import { fetchReadableSource } from "@/lib/site-context/source-document";
import { filterReachableUrls } from "@/lib/site-context/source-probe";
import { normalizeText } from "@/lib/site-context/source-page";

const MAX_SEARCHES = 2;
const MAX_PAGES = 2;
const PROJECT = /\b(road|bridge|expressway|mall|hospital|housing|railway|station|airport|flood control|highway)\b/i;

export async function searchCitedDevelopments(input: {
  site: { label: string; latitude: number; longitude: number };
  admin: AdminArea | null;
  businessCategoryId: string | null;
  radiusMeters: number;
  actorId?: string;
  now: Date;
  retrievedAt: string;
}): Promise<{ developments: Development[]; sources: ContextSource[]; gaps: ContextGap[] }> {
  if (!hasDeepSeekSearch()) {
    return {
      developments: [],
      sources: [],
      gaps: [
        {
          layer: "developments",
          text: "A search for announced projects was not run. Mapped places are not a complete list of planned work, and this is not a finding that nothing is planned.",
        },
      ],
    };
  }
  const place = input.admin?.names[0] ?? input.site.label.split(",")[0] ?? input.site.label;
  const queries = [`${place} infrastructure project road`.slice(0, 128), `${place} commercial development construction`.slice(0, 128)];
  const hits: { title: string; url: string }[] = [];
  let failures = 0;
  for (const query of queries.slice(0, MAX_SEARCHES)) {
    try {
      const { results } = await searchWeb(query, { actorId: input.actorId, source: "developments" });
      for (const result of results) {
        if (!hits.some((hit) => hit.url === result.url)) hits.push({ title: result.title, url: result.url });
      }
    } catch {
      failures += 1;
    }
  }
  if (failures === queries.length) {
    return {
      developments: [],
      sources: [],
      gaps: [
        {
          layer: "developments",
          text: "The search for announced projects did not finish. This is not a finding that nothing is planned.",
        },
      ],
    };
  }
  const template = getAnalysisTemplate(input.businessCategoryId);
  const developments: Development[] = [];
  const sources: ContextSource[] = [];
  const projectHits = hits.filter((hit) => PROJECT.test(hit.title));
  const reachable = new Set(await filterReachableUrls(projectHits.map((hit) => hit.url)));
  let opened = 0;
  for (const hit of projectHits) {
    if (opened >= MAX_PAGES) break;
    if (!reachable.has(hit.url)) continue;
    let page;
    try {
      page = await fetchReadableSource(hit.url);
    } catch {
      continue;
    }
    opened += 1;
    const name = hit.title.replace(/\s+/g, " ").trim().slice(0, 140);
    if (!page.text.includes(normalizeText(name.slice(0, 40)))) continue;
    const category = categoryFor(name);
    const statedStatus = /under construction/i.test(page.text)
      ? "under_construction"
      : /proposed|announced/i.test(page.text)
        ? "announced"
        : "unknown";
    const outlook = classifyOutlook(statedStatus, page.publishedAt, input.now);
    const tier = isGovernmentHost(page.hostname) ? "official" : "news";
    const sourceId = `cited-${sources.length + 1}`;
    sources.push({
      id: sourceId,
      provider: page.hostname,
      url: page.url,
      title: page.title,
      tier,
      publishedAt: page.publishedAt,
      retrievedAt: input.retrievedAt,
      coverage: "One public page that names a project. The page was checked for the project name.",
      limitation:
        tier === "news"
          ? "A secondary page. Confirm with the agency or developer. Announced projects may never be built."
          : "The page states the project. Plans and dates can change.",
    });
    developments.push({
      id: sourceId,
      name,
      category,
      status: outlook.status,
      latitude: null,
      longitude: null,
      distanceMeters: null,
      expectedCompletion: statedCompletion(page.text),
      actualCompletion: null,
      developerOrAgency: null,
      publishedAt: page.publishedAt,
      lastVerifiedAt: input.retrievedAt,
      outlook: outlook.outlook,
      businessRelevance: businessRelevance(category, template),
      confidence: confidenceForTier(tier, false),
      sourceIds: [sourceId],
    });
  }
  if (developments.length === 0) {
    return {
      developments,
      sources,
      gaps: [
        {
          layer: "developments",
          text: "No announced project could be verified from the pages opened. This is not a finding that nothing is planned.",
        },
      ],
    };
  }
  return { developments, sources, gaps: [] };
}

function categoryFor(name: string): DevelopmentCategory {
  if (/\b(road|bridge|expressway|railway|station|airport|highway)\b/i.test(name)) return "transport";
  if (/\bhousing\b/i.test(name)) return "residential";
  if (/\bhospital\b/i.test(name)) return "institutional";
  return "commercial";
}

function statedCompletion(text: string) {
  const match = text.match(/\b(?:complet(?:e|ion|ed)|opening)\b[^.]{0,40}\b(20\d{2})\b/i);
  return match?.[1] ?? null;
}
