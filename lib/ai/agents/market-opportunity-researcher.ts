import "server-only";

import { generateText, Output } from "ai";
import { z } from "zod";

import { confidentialityInstructions } from "@/lib/ai/agents/confidentiality";
import { selectDemographicPages } from "@/lib/ai/agents/demographic-coverage";
import { getChatModel } from "@/lib/ai/models";
import {
  MARKET_LOOKUP_FAILED,
  MARKET_RESEARCH_VERSION,
  marketCategorySchema,
  type MarketOpportunityResearch,
} from "@/lib/ai/schemas/market-opportunity";
import { figureAppearsIn, researchEvidenceSchema } from "@/lib/ai/schemas/research-finding";
import { hasDeepSeekSearch, searchWeb } from "@/lib/ai/web-search";
import { findBusinessCategory } from "@/lib/map/categories";
import { reverseGeocodeAdmin, type AdminArea } from "@/lib/mapbox/search";
import { recordApp } from "@/lib/logging/record";
import { fetchReadableSource, isFetchBlockedError } from "@/lib/site-context/source-document";
import { filterReachableUrls } from "@/lib/site-context/source-probe";
import { normalizeText, type SourcePage } from "@/lib/site-context/source-page";

const MAX_SEARCHES = 3;
const OPEN_PAGES = 3;
const PAGE_ATTEMPTS = 14;
const SEARCH_HITS = 10;

const instructions = `You research published indicators of demand for one business at one location. You do not talk to the owner. You do not score the site.

The searches and opened pages are already in the prompt. You cannot search again.

Rules:
- Report only what an opened excerpt states. Never invent visitor numbers, occupancy, revenue, room rates, market size, or profitability.
- A search snippet is not proof. Use an opened page URL.
- For a hotel, residential population, offices, apartments, and schools are not hotel demand. Do not report them as demand.
- Do not repeat competitor counts. Those come from a separate listing.
- If a number is stated, set value and unit only when the page states that number. Otherwise leave value null and quote a short phrase that appears on the page.
- If the excerpts do not support a demand indicator, add a notFound note that names what would help, such as city or provincial visitor arrivals for a hotel.
- Name the geography and period the source actually covers.

${confidentialityInstructions}`;

const candidateSchema = z.object({
  findings: z
    .array(
      z.object({
        category: marketCategorySchema,
        finding: z.string(),
        value: z.number().nullable(),
        unit: z.string().nullable(),
        geography: z.string().nullable(),
        period: z.string().nullable(),
        publisher: z.string(),
        url: z.string(),
        title: z.string().nullable(),
        publicationDate: z.string().nullable(),
        statedAsEstimate: z.boolean(),
        quote: z.string().nullable(),
        limitations: z.array(z.string()),
      }),
    )
    .max(6),
  notFound: z.array(z.object({ indicator: z.string(), note: z.string() })).max(6),
});

export type MarketResearchInput = {
  site: MarketOpportunityResearch["site"];
  businessCategoryId: string | null;
  purchase?: import("@/lib/assessment/operating-model").PurchaseChannel | null;
  actorId?: string;
};

export function marketSearchQueries(input: {
  place: string;
  country: string | null;
  businessCategoryId: string | null;
  purchase?: import("@/lib/assessment/operating-model").PurchaseChannel | null;
}) {
  const place = input.place.trim();
  if (!place) return [];
  const country = input.country?.trim() ?? "";
  const business = findBusinessCategory(input.businessCategoryId)?.label ?? "business";
  if (input.businessCategoryId === "hotel") {
    return [
      `${place} ${country} visitor arrivals tourism statistics`.replace(/\s+/g, " ").trim().slice(0, 128),
      `${place} accommodation hotel tourism official`.slice(0, 128),
      `${place} ${country} tourism statistics`.replace(/\s+/g, " ").trim().slice(0, 128),
    ].slice(0, MAX_SEARCHES);
  }
  if (input.purchase === "online") {
    return [
      `${place} ${country} shipping logistics ecommerce`.replace(/\s+/g, " ").trim().slice(0, 128),
      `${place} wholesale suppliers ${business}`.slice(0, 128),
    ];
  }
  if (input.purchase === "delivery") {
    return [
      `${place} ${country} ${business} delivery demand`.replace(/\s+/g, " ").trim().slice(0, 128),
      `${place} local economy residential`.slice(0, 128),
    ];
  }
  return [
    `${place} ${country} ${business} industry demand`.replace(/\s+/g, " ").trim().slice(0, 128),
    `${place} local economy commercial activity`.slice(0, 128),
  ];
}

function empty(input: MarketResearchInput, admin: AdminArea | null, outcome: "completed" | "failed", gaps: string[]): MarketOpportunityResearch {
  return {
    version: MARKET_RESEARCH_VERSION,
    outcome,
    site: input.site,
    businessCategoryId: input.businessCategoryId,
    adminLabel: admin?.label ?? null,
    retrievedAt: new Date().toISOString(),
    findings: [],
    gaps,
    gapDetails: gaps.map((note) => ({ indicator: "demand", kind: outcome === "failed" ? "unreadable_source" as const : "no_published" as const, note })),
    sources: [],
  };
}

export async function researchMarketOpportunity(input: MarketResearchInput): Promise<MarketOpportunityResearch> {
  const warn = (operation: string, error: unknown, extra?: Record<string, unknown>) =>
    recordApp({
      level: "warn",
      service: "market-research",
      error,
      actorId: input.actorId,
      metadata: { operation, ...extra },
    });
  let admin: AdminArea | null = null;
  try {
    admin = await reverseGeocodeAdmin({ latitude: input.site.latitude, longitude: input.site.longitude });
  } catch (error) {
    await warn("reverse-geocode", error);
  }
  if (!hasDeepSeekSearch()) {
    return empty(input, admin, "failed", ["Published demand indicators could not be looked up for this session."]);
  }
  const place = admin?.names.slice(0, 2).join(" ") || input.site.label.split(",")[0] || input.site.label;
  const queries = marketSearchQueries({
    place,
    country: admin?.country ?? null,
    businessCategoryId: input.businessCategoryId,
    purchase: input.purchase,
  });
  const seeded: { title: string; url: string; snippet: string }[] = [];
  let failures = 0;
  for (const query of queries) {
    try {
      const { results } = await searchWeb(query, { actorId: input.actorId, source: "market" });
      seeded.push(...results.slice(0, SEARCH_HITS).map((result) => ({ title: result.title, url: result.url, snippet: result.snippet })));
    } catch (error) {
      failures += 1;
      await warn("search", error);
    }
  }
  if (queries.length > 0 && failures === queries.length) {
    return empty(input, admin, "failed", [MARKET_LOOKUP_FAILED]);
  }
  const ranked = selectDemographicPages(seeded, admin?.countryCode, PAGE_ATTEMPTS).map((item) => item.url);
  const urls = await filterReachableUrls(ranked);
  const opened: SourcePage[] = [];
  const blockedHosts = new Set<string>();
  for (const url of urls) {
    if (opened.length >= OPEN_PAGES) break;
    let host = "";
    try {
      host = new URL(url).hostname.replace(/^www\./, "").toLowerCase();
    } catch {
      continue;
    }
    if (blockedHosts.has(host)) continue;
    try {
      opened.push(await fetchReadableSource(url));
    } catch (error) {
      await warn("open-page", error, { url });
      if (isFetchBlockedError(error)) blockedHosts.add(host);
    }
  }
  if (opened.length === 0) {
    return empty(input, admin, "failed", [MARKET_LOOKUP_FAILED]);
  }
  const business = findBusinessCategory(input.businessCategoryId)?.label ?? "business";
  let extracted: z.infer<typeof candidateSchema>;
  try {
    extracted = await extract(business, input.site.label, opened);
  } catch (error) {
    await warn("generate", error);
    try {
      extracted = await extract(business, input.site.label, opened);
    } catch (retryError) {
      await warn("generate-retry", retryError);
      return empty(input, admin, "failed", [MARKET_LOOKUP_FAILED]);
    }
  }
  return verify(input, admin, extracted, opened);
}

async function extract(business: string, siteLabel: string, opened: SourcePage[]) {
  const result = await generateText({
    model: getChatModel(),
    instructions,
    prompt: [
      `Business: ${business}. Site label: ${siteLabel}.`,
      ...opened.map((page) => `URL: ${page.url}\nTitle: ${page.title ?? ""}\nExcerpt: ${page.text.slice(0, 2500)}`),
    ].join("\n\n"),
    output: Output.object({ schema: candidateSchema }),
  });
  return result.output;
}

function verify(
  input: MarketResearchInput,
  admin: AdminArea | null,
  extracted: z.infer<typeof candidateSchema>,
  opened: SourcePage[],
): MarketOpportunityResearch {
  const pages = new Map(opened.map((page) => [page.url, page]));
  const result = empty(
    input,
    admin,
    "completed",
    extracted.notFound.map((item) => `${item.indicator}: ${item.note}`),
  );
  if (result.gaps.length === 0 && extracted.findings.length === 0) {
    const help =
      input.businessCategoryId === "hotel"
        ? "No checked page stated visitor arrivals, tourism activity, or room supply. City or provincial visitor statistics would help. This is not a finding that demand is absent."
        : "No checked page stated a demand indicator for this business. This is not a finding that demand is absent.";
    result.gaps.push(help);
  }
  const sources = new Map<string, MarketOpportunityResearch["sources"][number]>();
  for (const candidate of extracted.findings) {
    const page = pages.get(candidate.url);
    if (!page) continue;
    if (candidate.value !== null && !figureAppearsIn(page.text, candidate.value)) continue;
    if (candidate.value === null) {
      const quote = candidate.quote?.trim() ?? "";
      if (quote.length < 20 || !page.text.includes(normalizeText(quote))) continue;
    }
    let source = sources.get(page.url);
    if (!source) {
      source = {
        id: `market-src-${sources.size + 1}`,
        publisher: candidate.publisher,
        url: page.url,
        title: page.title ?? candidate.title,
        publishedAt: page.publishedAt ?? candidate.publicationDate,
        retrievedAt: result.retrievedAt,
        excerpt: (candidate.quote ?? page.text.slice(0, 240)).trim(),
      };
      sources.set(page.url, source);
    }
    const hosts = new Set([...sources.values()].map((item) => {
      try {
        return new URL(item.url).hostname;
      } catch {
        return item.url;
      }
    }));
    result.findings.push({
      id: `market-${result.findings.length + 1}`,
      category: candidate.category,
      finding: candidate.finding,
      value: candidate.value,
      unit: candidate.unit,
      geography: candidate.geography,
      period: candidate.period,
      evidence: candidate.statedAsEstimate ? "estimated" : researchEvidenceSchema.parse("researched"),
      confidence: hosts.size > 1 ? "medium" : "low",
      limitations: [
        "This is a published indicator, not a forecast of revenue, occupancy, or profit.",
        ...candidate.limitations,
      ],
      sourceIds: [source.id],
    });
  }
  result.sources = [...sources.values()];
  if (result.findings.length === 0 && !result.gaps.some((gap) => gap.includes("not a finding"))) {
    result.gaps.push(
      input.businessCategoryId === "hotel"
        ? "No visitor, tourism, or room-supply figure survived a check against the opened pages. This is not a finding that hotel demand is absent."
        : "No demand indicator survived a check against the opened pages. This is not a finding that opportunity is absent.",
    );
  }
  return result;
}
