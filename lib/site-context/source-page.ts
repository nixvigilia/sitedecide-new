import { Readability } from "@mozilla/readability";
import { parseHTML } from "linkedom";

const MAX_BYTES = 2_000_000;
const BLOCKED_HOST = /^(localhost|.*\.local|.*\.internal|.*\.localhost)$/i;
const IP_LITERAL = /^\d+(\.\d+){3}$|^\[.*\]$/;

export type HtmlExtractionMethod = "readability" | "strip_tags";

export type SourcePage = {
  url: string;
  hostname: string;
  title: string | null;
  publishedAt: string | null;
  /** Lowercased visible text, whitespace collapsed. */
  text: string;
  /** How HTML was reduced. Omitted for PDF, CSV, and spreadsheets. Not shown to the adviser. */
  extractionMethod?: HtmlExtractionMethod;
};

/** Public web pages only: no IP literals or internal hostnames. */
export function assertPublicUrl(raw: string) {
  const url = new URL(raw);
  if (url.protocol !== "https:" && url.protocol !== "http:") throw new Error("Only web links can be cited.");
  if (BLOCKED_HOST.test(url.hostname) || IP_LITERAL.test(url.hostname)) {
    throw new Error("That link is not a public web page.");
  }
  return url;
}

const PUBLISHED_META = [
  /<meta[^>]+(?:property|name)=["'](?:article:published_time|og:published_time|datePublished|date|dc\.date|pubdate)["'][^>]*content=["']([^"']+)["']/i,
  /<meta[^>]+content=["']([^"']+)["'][^>]*(?:property|name)=["'](?:article:published_time|og:published_time|datePublished|date|dc\.date|pubdate)["']/i,
  /"datePublished"\s*:\s*"([^"]+)"/i,
];

function decode(value: string) {
  return value
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}

export function normalizeText(value: string) {
  return decode(value).toLowerCase().replace(/\s+/g, " ").trim();
}

const STATISTICAL_HTML = /population|census|household|<table\b/i;
function navBoilerplateHits(text: string) {
  return text.match(/\b(home|about|contact|privacy|menu|cookie)\b/gi)?.length ?? 0;
}

function stripTags(html: string) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ");
}

function looksStatistical(html: string, url: URL) {
  return STATISTICAL_HTML.test(html) || STATISTICAL_HTML.test(url.pathname);
}

/** Article text is useful when it is long enough and not mostly repeated navigation. */
export function readabilityTextIsUseful(text: string) {
  const trimmed = text.trim();
  if (trimmed.length < 200) return false;
  const navHits = navBoilerplateHits(trimmed);
  if (navHits > 8 && trimmed.length < 1_200) return false;
  return true;
}

function readabilityText(html: string, url: URL) {
  try {
    const { document } = parseHTML(html);
    Object.defineProperty(document, "URL", { value: url.toString(), configurable: true });
    const article = new Readability(document).parse();
    const text = article?.textContent?.trim() ?? "";
    return text || null;
  } catch {
    return null;
  }
}

export function parseSourceHtml(html: string, url: URL): SourcePage {
  const title = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1];
  let publishedAt: string | null = null;
  for (const pattern of PUBLISHED_META) {
    const match = html.match(pattern)?.[1];
    if (match && !Number.isNaN(Date.parse(match))) {
      publishedAt = new Date(match).toISOString();
      break;
    }
  }
  const stripped = normalizeText(stripTags(html));
  const statistical = looksStatistical(html, url);
  let extractionMethod: HtmlExtractionMethod = "strip_tags";
  let text = stripped;
  if (!statistical) {
    const article = readabilityText(html, url);
    if (article && readabilityTextIsUseful(article)) {
      text = normalizeText(article);
      extractionMethod = "readability";
    }
  } else if (!stripped) {
    const article = readabilityText(html, url);
    if (article && readabilityTextIsUseful(article)) {
      text = normalizeText(article);
      extractionMethod = "readability";
    }
  }
  return {
    url: url.toString(),
    hostname: url.hostname.toLowerCase(),
    title: title ? decode(title).replace(/\s+/g, " ").trim().slice(0, 200) : null,
    publishedAt,
    text,
    extractionMethod,
  };
}

/** Fetch a cited page so claims can be checked against what it actually says. */
export async function fetchSourcePage(raw: string): Promise<SourcePage> {
  const { fetchWithPublicRedirects, SOURCE_FETCH_TIMEOUT_MS } = await import("@/lib/site-context/source-fetch");
  const { response, finalUrl } = await fetchWithPublicRedirects(raw, { timeoutMs: SOURCE_FETCH_TIMEOUT_MS });
  if (!response.ok) throw new Error(`The source page returned status ${response.status}.`);
  const type = response.headers.get("content-type") ?? "";
  if (!type.includes("html") && !type.includes("text")) throw new Error("The source is not a web page that can be read.");
  const body = await response.text();
  return parseSourceHtml(body.slice(0, MAX_BYTES), finalUrl);
}
