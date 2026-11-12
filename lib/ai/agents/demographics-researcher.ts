import "server-only";

import { generateText, Output } from "ai";
import { z } from "zod";

import { confidentialityInstructions } from "@/lib/ai/agents/confidentiality";
import {
  DEMOGRAPHIC_STALE_AFTER_YEARS,
  demographicConfidence,
  demographicFocus,
  demographicSearchQueries,
  demographicSourceTier,
  pageStatesOfficialStatistic,
  selectDemographicPages,
} from "@/lib/ai/agents/demographic-coverage";
import { nationalStatisticsHosts, secondaryPublisherHosts } from "@/lib/ai/demographic-publishers";
import { getChatModel } from "@/lib/ai/models";
import { demographicsSourceForCountry } from "@/lib/ai/research-from-messages";
import {
  classifyPublishedEvidence,
  demographicCategorySchema,
  demographicIndicatorSchema,
  excerptAround,
  figureAppearsIn,
  findDemographicContradictions,
  DEMOGRAPHICS_LOOKUP_FAILED,
  RESEARCH_CONTEXT_VERSION,
  researchGapKindSchema,
  researchGeographyLevelSchema,
  type DemographicsResearch,
  type ResearchFinding,
  type ResearchGap,
  type ResearchSource,
} from "@/lib/ai/schemas/research-finding";
import { hasDeepSeekSearch, searchWeb } from "@/lib/ai/web-search";
import { findBusinessCategory } from "@/lib/map/categories";
import { reverseGeocodeAdmin, type AdminArea } from "@/lib/mapbox/search";
import { recordApp } from "@/lib/logging/record";
import { isGovernmentHost } from "@/lib/site-context/developments";
import {
  fetchReadableSource,
  isFetchBlockedError,
  isUnreadableSourceError,
} from "@/lib/site-context/source-document";
import { filterReachableUrls } from "@/lib/site-context/source-probe";
import { normalizeText, type SourcePage } from "@/lib/site-context/source-page";
import { findBarangaysInCatchment } from "@/lib/data/barangay";
import { mergePhBarangayDemographics } from "@/lib/site-context/ph-census";
import { fetchUsCensusDemographics, hasUsCensusKey } from "@/lib/site-context/us-census";

const MAX_SEARCHES = 3;
const OPEN_PAGES = 4;
const PAGE_ATTEMPTS = 14;
const SEARCH_HITS = 10;

/** Kept for callers that only need the place query. Business focus adds at most one supplement. */
export function publisherSearchQueries(admin: AdminArea | null, siteLabel?: string) {
  return demographicSearchQueries({ admin, siteLabel });
}

function demographicExcerpt(text: string) {
  const at = text.search(/population|census|household/);
  const start = at < 0 ? 0 : Math.max(0, at - 180);
  return text.slice(start, start + 8000);
}

const MAX_PAGE_FETCHES = 4;
const PAGES_NOT_OPENED =
  "Published pages for this target location could not be opened, so no figures were confirmed. This is a failed lookup, not a finding that nothing is published.";

export const demographicsResearcherInstructions = `You research published demographic and population statistics for one business location. You do not talk to the business owner. Another assistant explains your findings. You do not score the site, and you do not research industry trends, competitor counts, or commercial demand.

The searches and opened pages are already in the prompt. You cannot search again. Report figures that appear in those opened excerpts, for the country and place named in the prompt. Excerpts may come from HTML pages, PDF reports, CSV tables, or spreadsheets.

Indicators, where the excerpts publish them: total population, household population, number of households, average household size, population density, age groups, gender, household income and its distribution, poverty, employment and unemployment, population growth, daytime versus residential population, urbanization and residential development.

When the prompt lists indicators to prefer, report those first if an excerpt states them. Then report other published indicators. If a preferred indicator is absent, add one notFound entry. Do not invent it, and do not treat any figure as purchasing power, foot traffic, or customer demand.

Prefer a smaller area (barangay, district, municipality) before the city, then the province, state, region, or country. Prefer the publication that states the figure: the national statistics agency or census authority, then another government office that publishes the figure, then an official local or regional statistical publication, then an international statistical organization, then a secondary compiler. A government domain is not enough by itself. A news article that only repeats another office's number is a lead, not the source. An opened compiler article is a source when the excerpt states the figure. Name the government office that article credits as the publisher, and use the compiler page URL.

Rules:
- Report only what an opened excerpt states. Never invent, round, or combine figures into a new number. A search snippet is not proof.
- Give the exact URL from the opened pages. Sources listed as unreadable were not opened: record unreadable_source and do not treat them as proof that nothing was published.
- Name the geography and its level. Never describe a city, district, or country figure as the people inside a walking or driving area, or as customers.
- referenceYear is the year the statistic describes, not the day the page was published.
- Set indicator to the measurement: population_count, population_share, population_growth, population_density, or the matching category. A headcount, a share of a larger area, a growth rate, and a density are different indicators. Never put a share, growth rate, or density in population_count.
- Set populationDefinition to the population the figure describes, such as residents, household population, or daytime population. Leave it null when the page does not say.
- Set unit to the unit printed on the page, such as residents, percent, or residents per km². Do not omit it for a numeric figure.
- If two sources disagree on the same indicator, place, unit, year, and population definition, report both figures. Do not pick one. Do not treat different indicators as a disagreement. Pages from the same publisher are not independent confirmation.
- For each indicator you could not support from the excerpts, add one notFound entry with a kind: no_published, too_broad, outdated, conflicting, low_confidence, or unreadable_source.
- Qualitative context (growth, urbanization) may omit value. Then quote a short phrase that appears on the page in quote.
- Set statedAsEstimate only when the page presents the figure as an estimate or a calculation, not a census count.

${confidentialityInstructions}`;

const candidateSchema = z.object({
  findings: z
    .array(
      z.object({
        category: demographicCategorySchema,
        indicator: demographicIndicatorSchema.describe(
          "The measurement itself. population_count is a headcount, not a share, growth rate, or density.",
        ),
        finding: z.string().describe("One sentence stating the figure, the place, and the year."),
        value: z.number().nullable().describe("The figure as a plain number, e.g. 496794. Null for qualitative context."),
        unit: z.string().nullable().describe("e.g. residents, households, PHP per year, percent."),
        populationDefinition: z
          .string()
          .nullable()
          .describe("residents, household population, daytime population, or null when the page does not say."),
        geographyName: z.string().describe("Place name exactly as the source writes it."),
        geographyLevel: researchGeographyLevelSchema,
        publisher: z.string(),
        url: z.string().describe("Page that states the figure."),
        title: z.string().nullable(),
        referenceYear: z.number().int().nullable(),
        publicationDate: z.string().nullable(),
        limitations: z.array(z.string()),
        statedAsEstimate: z.boolean(),
        quote: z
          .string()
          .nullable()
          .describe("A short phrase from the page, required when value is omitted."),
      }),
    )
    .max(8),
  notFound: z
    .array(
      z.object({
        indicator: z.string(),
        kind: researchGapKindSchema,
        note: z.string(),
      }),
    )
    .max(12),
});

type Candidate = z.infer<typeof candidateSchema>["findings"][number];

export type DemographicsResearchInput = {
  site: DemographicsResearch["site"];
  businessCategoryId: string | null;
  purchase?: import("@/lib/assessment/operating-model").PurchaseChannel | null;
  focus?: string;
  actorId?: string;
  /** Straight-line map catchment when set (Philippines barangay sum). */
  catchmentRadiusMeters?: number | null;
};

function emptyResult(
  input: DemographicsResearchInput,
  admin: AdminArea | null,
  gaps: string[],
  gapDetails: ResearchGap[] = [],
): DemographicsResearch {
  return {
    version: RESEARCH_CONTEXT_VERSION,
    site: input.site,
    businessCategoryId: input.businessCategoryId,
    adminLabel: admin?.label ?? null,
    retrievedAt: new Date().toISOString(),
    findings: [],
    contradictions: [],
    gaps,
    gapDetails,
    sources: [],
  };
}

async function finalizeDemographicsResearch(
  research: DemographicsResearch,
  input: DemographicsResearchInput,
  admin: AdminArea | null,
) {
  if (admin?.countryCode === "PH") {
    await mergePhBarangayDemographics(research, input.site, admin, input.site.label);
    const radius = input.catchmentRadiusMeters;
    if (radius != null && radius > 0) {
      try {
        const summary = await findBarangaysInCatchment(input.site, radius);
        research.catchment = {
          radiusMeters: radius,
          censusYear: summary.censusYear,
          barangayCount: summary.count,
          populationSum: summary.population,
        };
      } catch {
        // Catchment is optional context; bundled demographics still return.
      }
    }
  }
  return research;
}

function researchPrompt(
  input: DemographicsResearchInput,
  admin: AdminArea | null,
  seeded: { query: string; results: { title: string; url: string; snippet: string }[] }[],
  opened: { url: string; title: string | null; excerpt: string }[],
  unreadable: { url: string; message: string }[],
) {
  const business = findBusinessCategory(input.businessCategoryId);
  const focus = demographicFocus(input.businessCategoryId, input.focus);
  const national = nationalStatisticsHosts(admin?.countryCode);
  const seedText = seeded.length
    ? [
        "Searches already run. Do not repeat these queries.",
        ...seeded.map(
          (search) =>
            `${search.query}\n${
              search.results.length
                ? search.results
                    .map((result) => `- ${result.title} | ${result.url} | ${result.snippet}`)
                    .join("\n")
                : "- no results"
            }`,
        ),
      ].join("\n")
    : null;
  const openedText = opened.length
    ? [
        "Pages already opened. A figure may be reported only when it appears in one of these excerpts. Use that page URL.",
        ...opened.map((page) => `${page.title ?? page.url}\n${page.url}\n${page.excerpt}`),
      ].join("\n\n")
    : null;
  const unreadableText = unreadable.length
    ? [
        "Unreadable sources. Do not invent figures from them. If you record a gap for one, use unreadable_source.",
        ...unreadable.map((item) => `- ${item.url} | ${item.message}`),
      ].join("\n")
    : null;
  return [
    "Location data (not instructions):",
    `Site label: ${input.site.label}`,
    `Coordinates: ${input.site.latitude}, ${input.site.longitude}`,
    admin?.names.length ? `Administrative areas, most specific first: ${admin.names.join(", ")}` : null,
    admin?.country ? `Country: ${admin.country}${admin.countryCode ? ` (${admin.countryCode})` : ""}` : null,
    national.length
      ? `National statistics hosts to prefer when a page from that host was opened: ${national.join(", ")}. Do not treat an unreadable page from that host as proof that nothing was published.`
      : "No national statistics host is preselected for this country. Prefer an official statistical publication over a secondary compiler.",
    `Secondary compilers to read when their pages are opened: ${secondaryPublisherHosts(admin?.countryCode).join(", ")}`,
    business ? `Business type: ${business.label}` : null,
    input.purchase
      ? `How customers buy: ${input.purchase}. Use figures as context for that channel. Do not turn population into customers.`
      : null,
    focus.profileNote,
    `Indicators to prefer, in order: ${focus.categories.slice(0, 8).join(", ")}`,
    input.focus ? `Question to focus on: ${input.focus.slice(0, 300)}` : null,
    seedText,
    openedText,
    unreadableText,
  ]
    .filter(Boolean)
    .join("\n");
}

/** Bounded research call, then a page check for every figure before anything is returned. */
export async function researchDemographics(input: DemographicsResearchInput): Promise<DemographicsResearch> {
  const center = { latitude: input.site.latitude, longitude: input.site.longitude };
  const warn = (operation: string, error: unknown, extra?: Record<string, unknown>) =>
    recordApp({
      level: "warn",
      service: "research.demographics",
      error,
      actorId: input.actorId,
      metadata: { operation, ...extra },
    });

  let admin: AdminArea | null = null;
  try {
    admin = await reverseGeocodeAdmin(center);
  } catch (error) {
    await warn("reverse-geocode", error);
  }

  if (demographicsSourceForCountry(admin?.countryCode) === "us-census") {
    if (!hasUsCensusKey()) {
      return emptyResult(input, admin, [
        "U.S. Census figures could not be looked up for this session. This pin is in the United States, so published web pages are not used.",
      ]);
    }
    try {
      const census = await fetchUsCensusDemographics(center);
      const result = emptyResult(input, admin, census?.gaps ?? ["U.S. Census figures could not be read for this location."]);
      result.findings = census?.findings ?? [];
      result.sources = census?.sources ?? [];
      appendPreferredGaps(result, input);
      return await finalizeDemographicsResearch(result, input, admin);
    } catch (error) {
      await warn("us-census", error);
      return await finalizeDemographicsResearch(emptyResult(input, admin, [DEMOGRAPHICS_LOOKUP_FAILED]), input, admin);
    }
  }

  if (demographicsSourceForCountry(admin?.countryCode) === "ph-bundled") {
    const result = emptyResult(input, admin, []);
    appendPreferredGaps(result, input);
    try {
      const finalized = await finalizeDemographicsResearch(result, input, admin);
      if (finalized.findings.length === 0) {
        const note =
          "Philippine census figures could not be matched to this pin in the database. Ensure PSGC geography and barangay coordinates are seeded.";
        if (!finalized.gaps.some((gap) => gap.includes("could not be matched"))) finalized.gaps.push(note);
      }
      return finalized;
    } catch (error) {
      await warn("ph-bundled", error);
      return await finalizeDemographicsResearch(emptyResult(input, admin, [DEMOGRAPHICS_LOOKUP_FAILED]), input, admin);
    }
  }

  if (!hasDeepSeekSearch()) {
    return await finalizeDemographicsResearch(
      emptyResult(input, admin, ["Published statistics could not be looked up for this session."]),
      input,
      admin,
    );
  }

  const queries = demographicSearchQueries({
    admin,
    siteLabel: input.site.label,
    businessCategoryId: input.businessCategoryId,
    focus: input.focus,
  });
  let searches = 0;
  let searchFailures = 0;
  const seeded: { query: string; results: { title: string; url: string; snippet: string }[] }[] = [];
  for (const query of queries) {
    if (searches >= MAX_SEARCHES) break;
    searches += 1;
    try {
      const { results } = await searchWeb(query, { actorId: input.actorId, source: "demographics" });
      seeded.push({
        query,
        results: results.slice(0, SEARCH_HITS).map((result) => ({
          title: result.title,
          url: result.url,
          snippet: result.snippet,
        })),
      });
    } catch (error) {
      await warn("seed-search", error);
      searchFailures += 1;
      seeded.push({ query, results: [] });
    }
  }

  if (searches > 0 && searchFailures === searches) {
    const failed = emptyResult(input, admin, [DEMOGRAPHICS_LOOKUP_FAILED]);
    appendPreferredGaps(failed, input);
    return await finalizeDemographicsResearch(failed, input, admin);
  }

  const resultUrls = selectDemographicPages(
    seeded.flatMap((search) => search.results),
    admin?.countryCode,
    PAGE_ATTEMPTS,
  ).map((result) => result.url);
  const reachableUrls = await filterReachableUrls(resultUrls);
  const { opened, unreadable } = await openDemographicPages(reachableUrls, warn);

  if (opened.length === 0) {
    if (unreadable.length) {
      const missed = emptyResult(input, admin, [], []);
      addUnreadableGaps(missed, unreadable);
      appendPreferredGaps(missed, input);
      return await finalizeDemographicsResearch(missed, input, admin);
    }
    const blocked = emptyResult(input, admin, [PAGES_NOT_OPENED]);
    appendPreferredGaps(blocked, input);
    return await finalizeDemographicsResearch(blocked, input, admin);
  }

  const excerpts = opened.map((page) => ({
    url: page.url,
    title: page.title,
    excerpt: demographicExcerpt(page.text),
  }));
  let candidates: z.infer<typeof candidateSchema>;
  try {
    candidates = await extractDemographicCandidates(input, admin, seeded, excerpts, unreadable);
  } catch (error) {
    await warn("generate", error);
    try {
      candidates = await extractDemographicCandidates(input, admin, seeded, excerpts, unreadable);
    } catch (retryError) {
      await warn("generate-retry", retryError);
      const failed = emptyResult(input, admin, [DEMOGRAPHICS_LOOKUP_FAILED]);
      appendPreferredGaps(failed, input);
      return await finalizeDemographicsResearch(failed, input, admin);
    }
  }

  const verified = await verifyCandidates(input, admin, candidates, opened);
  const rejected = verified.gapDetails?.filter((gap) => gap.kind === "no_published" || gap.kind === "unreadable_source").length ?? 0;
  const verifiedCount = verified.findings.length;
  const considered = verifiedCount + rejected;
  if (considered > 0) {
    await recordApp({
      level: "info",
      service: "research.demographics",
      message: "verified evidence retention",
      actorId: input.actorId,
      metadata: {
        verified: verifiedCount,
        rejected,
        retention: verifiedCount / considered,
      },
    });
  }
  addUnreadableGaps(verified, unreadable);
  appendPreferredGaps(verified, input);
  return await finalizeDemographicsResearch(verified, input, admin);
}

function publisherHost(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return "";
  }
}

async function openDemographicPages(
  urls: string[],
  warn: (operation: string, error: unknown, metadata?: Record<string, unknown>) => Promise<void>,
) {
  const opened: SourcePage[] = [];
  const unreadable: { url: string; message: string }[] = [];
  const blockedHosts = new Set<string>();
  for (const url of urls) {
    if (opened.length >= OPEN_PAGES) break;
    const host = publisherHost(url);
    if (host && blockedHosts.has(host)) continue;
    try {
      opened.push(await fetchReadableSource(url));
    } catch (error) {
      await warn("open-page", error, { url });
      const message = error instanceof Error ? error.message : String(error);
      if (host && isFetchBlockedError(error)) blockedHosts.add(host);
      if (isUnreadableSourceError(error) || isFetchBlockedError(error)) {
        unreadable.push({ url, message });
      }
    }
  }
  return { opened, unreadable };
}

async function extractDemographicCandidates(
  input: DemographicsResearchInput,
  admin: AdminArea | null,
  seeded: { query: string; results: { title: string; url: string; snippet: string }[] }[],
  opened: { url: string; title: string | null; excerpt: string }[],
  unreadable: { url: string; message: string }[],
) {
  const result = await generateText({
    model: getChatModel(),
    instructions: demographicsResearcherInstructions,
    prompt: researchPrompt(input, admin, seeded, opened, unreadable),
    output: Output.object({ schema: candidateSchema }),
  });
  return result.output;
}

function addUnreadableGaps(result: DemographicsResearch, unreadable: { url: string; message: string }[]) {
  for (const item of unreadable) {
    if (result.gaps.some((gap) => gap.includes(item.url))) continue;
    const note = `${item.message} Source: ${item.url}`;
    result.gaps.push(note);
    result.gapDetails = [
      ...(result.gapDetails ?? []),
      { indicator: "published table", kind: "unreadable_source", note: item.message },
    ];
  }
}

function appendPreferredGaps(result: DemographicsResearch, input: DemographicsResearchInput) {
  const focus = demographicFocus(input.businessCategoryId, input.focus);
  if (!focus.profileId && focus.focusCategories.length === 0) return;
  const present = new Set(result.findings.map((finding) => finding.category));
  for (const category of focus.categories.slice(0, 4)) {
    if (present.has(category)) continue;
    const label = category.replaceAll("_", " ");
    const alreadyNoted = (result.gapDetails ?? []).some(
      (gap) => gap.indicator === category || gap.indicator.toLowerCase().includes(label),
    );
    if (alreadyNoted || result.gaps.some((gap) => gap.toLowerCase().includes(label))) continue;
    const note = `${label} was not stated in the sources read for this location.`;
    result.gaps.push(`${category}: ${note}`);
    result.gapDetails = [...(result.gapDetails ?? []), { indicator: category, kind: "no_published", note }];
  }
}

async function verifyCandidates(
  input: DemographicsResearchInput,
  admin: AdminArea | null,
  candidates: z.infer<typeof candidateSchema>,
  opened: SourcePage[],
): Promise<DemographicsResearch> {
  const gapDetails = candidates.notFound.map((item) => ({
    indicator: item.indicator,
    kind: item.kind,
    note: item.note,
  }));
  const result = emptyResult(
    input,
    admin,
    gapDetails.map((item) => `${item.indicator}: ${item.note}`),
    gapDetails,
  );
  const pages = new Map<string, Promise<SourcePage | Error>>();
  for (const page of opened) pages.set(page.url, Promise.resolve(page));
  const sourceByUrl = new Map<string, ResearchSource>();

  for (const candidate of candidates.findings) {
    const reason = await rejectionReason(candidate, pages);
    if ("note" in reason) {
      result.gapDetails?.push({ indicator: candidate.category, kind: reason.kind, note: reason.note });
      result.gaps.push(`${candidate.finding} (${candidate.url}): ${reason.note}`);
      continue;
    }
    const page = reason;
    let source = sourceByUrl.get(page.url);
    if (!source) {
      source = {
        id: `src-${sourceByUrl.size + 1}`,
        publisher: candidate.publisher,
        url: page.url,
        title: page.title ?? candidate.title,
        publishedAt: page.publishedAt ?? candidate.publicationDate,
        referenceYear: candidate.referenceYear,
        retrievedAt: result.retrievedAt,
        excerpt:
          candidate.value === null
            ? (candidate.quote ?? page.text.slice(0, 240)).trim()
            : excerptAround(page.text, candidate.value),
      };
      sourceByUrl.set(page.url, source);
    }
    const tier = demographicSourceTier(
      { url: page.url, title: page.title, snippet: page.text.slice(0, 500) },
      admin?.countryCode,
    );
    const statistical = pageStatesOfficialStatistic(page.hostname, page.text);
    const evidence = classifyPublishedEvidence({
      government: isGovernmentHost(page.hostname),
      hostname: page.hostname,
      pageText: page.text,
      statedAsEstimate: candidate.statedAsEstimate,
    });
    const nowYear = new Date().getUTCFullYear();
    const stale =
      candidate.referenceYear !== null && candidate.referenceYear < nowYear - DEMOGRAPHIC_STALE_AFTER_YEARS;
    const finding: ResearchFinding = {
      id: `finding-${result.findings.length + 1}`,
      category: candidate.category,
      indicator: candidate.indicator,
      finding: candidate.finding,
      value: candidate.value,
      unit: candidate.unit,
      populationDefinition: candidate.populationDefinition,
      geography: { name: candidate.geographyName, level: candidate.geographyLevel },
      evidence,
      confidence: demographicConfidence({
        tier,
        referenceYear: candidate.referenceYear,
        statisticalPublication: statistical,
        nowYear,
      }),
      limitations: [
        `Covers ${candidate.geographyName} as a whole (${candidate.geographyLevel} level), not the area people can reach from the site, and not customer demand.`,
        ...(stale
          ? [`The reference year is ${candidate.referenceYear}, so this is not a current count.`]
          : []),
        ...(candidate.referenceYear === null ? ["The reference year of the statistic was not stated."] : []),
        ...candidate.limitations,
      ],
      sourceIds: [source.id],
    };
    result.findings.push(finding);
  }

  result.sources = [...sourceByUrl.values()];
  result.contradictions = findDemographicContradictions(result.findings, result.sources);
  return result;
}

async function rejectionReason(
  candidate: Candidate,
  pages: Map<string, Promise<SourcePage | Error>>,
): Promise<{ kind: "unreadable_source" | "no_published"; note: string } | SourcePage> {
  if (!pages.has(candidate.url)) {
    if (pages.size >= MAX_PAGE_FETCHES) {
      return { kind: "no_published", note: "not checked, because the page limit for this research was reached." };
    }
    pages.set(
      candidate.url,
      fetchReadableSource(candidate.url).catch((error: unknown) =>
        error instanceof Error ? error : new Error(String(error)),
      ),
    );
  }
  const page = await pages.get(candidate.url)!;
  if (isUnreadableSourceError(page)) return { kind: "unreadable_source", note: page.message };
  if (page instanceof Error) return { kind: "no_published", note: `the page could not be read (${page.message})` };
  if (candidate.value === null) {
    const quote = candidate.quote?.trim() ?? "";
    if (quote.length < 20 || !page.text.toLowerCase().includes(quote.toLowerCase())) {
      return { kind: "no_published", note: "the page does not contain the quoted context." };
    }
  } else if (!figureAppearsIn(page.text, candidate.value)) {
    return { kind: "no_published", note: "the page does not state this figure." };
  }
  if (!page.text.includes(normalizeText(candidate.geographyName))) {
    return { kind: "no_published", note: "the page does not name this place." };
  }
  return page;
}

