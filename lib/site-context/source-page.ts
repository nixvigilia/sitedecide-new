const MAX_BYTES = 2_000_000;
const BLOCKED_HOST = /^(localhost|.*\.local|.*\.internal|.*\.localhost)$/i;
const IP_LITERAL = /^\d+(\.\d+){3}$|^\[.*\]$/;

export type SourcePage = {
  url: string;
  hostname: string;
  title: string | null;
  publishedAt: string | null;
  /** Lowercased visible text, whitespace collapsed. */
  text: string;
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
  const text = normalizeText(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]+>/g, " "),
  );
  return {
    url: url.toString(),
    hostname: url.hostname.toLowerCase(),
    title: title ? decode(title).replace(/\s+/g, " ").trim().slice(0, 200) : null,
    publishedAt,
    text,
  };
}

/** Fetch a cited page so claims can be checked against what it actually says. */
export async function fetchSourcePage(raw: string): Promise<SourcePage> {
  const url = assertPublicUrl(raw);
  const response = await fetch(url, {
    redirect: "follow",
    signal: AbortSignal.timeout(15_000),
    headers: {
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
      Accept: "text/html,application/xhtml+xml",
    },
  });
  if (!response.ok) throw new Error(`The source page returned status ${response.status}.`);
  assertPublicUrl(response.url || url.toString());
  const type = response.headers.get("content-type") ?? "";
  if (!type.includes("html") && !type.includes("text")) throw new Error("The source is not a web page that can be read.");
  const body = await response.text();
  return parseSourceHtml(body.slice(0, MAX_BYTES), new URL(response.url || url.toString()));
}
