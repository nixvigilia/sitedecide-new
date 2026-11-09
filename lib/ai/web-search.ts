import "server-only";

import type { AppLogLevel } from "@/lib/generated/prisma/enums";
import { recordApp } from "@/lib/logging/record";

const SEARCH_URL = "https://api.deepseek.com/v1/tools/search";
const MAX_ATTEMPTS = 3;
const MAX_RETRY_WAIT_MS = 5_000;

export type SearchWebContext = {
  actorId?: string;
  /** Where the search was triggered (for log grouping). */
  source?: "chat" | "demographics" | "market" | "developments";
};

type SearchLogEvent =
  | "rate_limited"
  | "rate_limit_exhausted"
  | "rate_limit_recovered"
  | "transient_error"
  | "transient_error_exhausted"
  | "http_error";

type DeepSeekSearchResult = {
  title?: string;
  url?: string;
  snippet?: string;
  summary?: string;
  site_name?: string | null;
  date?: string | null;
};

export function hasDeepSeekSearch() {
  return Boolean(process.env.DEEPSEEK_API_KEY?.trim());
}

function sleep(ms: number) {
  return new Promise<void>((resolve) => setTimeout(resolve, ms));
}

function jitterMs(max: number) {
  return Math.floor(Math.random() * max);
}

/** DeepSeek: retry 408, 429, and transient 5xx on Search (see Search & Fetch guide). */
function isDeepSeekSearchRetryable(status: number) {
  return status === 408 || status === 429 || status === 500 || status === 502 || status === 503 || status === 504;
}

function parseRetryAfterMs(header: string | null): number | null {
  if (!header) return null;
  const asSeconds = Number(header);
  if (Number.isFinite(asSeconds) && asSeconds >= 0) return asSeconds * 1000;
  const asDate = Date.parse(header);
  if (!Number.isNaN(asDate)) return Math.max(0, asDate - Date.now());
  return null;
}

function retryWaitMs(attempt: number, retryAfterHeader: string | null) {
  const fromHeader = parseRetryAfterMs(retryAfterHeader);
  if (fromHeader != null) return Math.min(fromHeader, MAX_RETRY_WAIT_MS);
  const exponential = Math.min(400 * 2 ** attempt, 2_000);
  return Math.min(exponential + jitterMs(250), MAX_RETRY_WAIT_MS);
}

async function readErrorBody(response: Response) {
  const text = await response.text().catch(() => "");
  return text ? text.slice(0, 500) : null;
}

async function logDeepSeekSearch(input: {
  level: AppLogLevel;
  message: string;
  event: SearchLogEvent;
  status: number;
  attempt: number;
  query: string;
  context: SearchWebContext;
  retryAfterMs?: number | null;
  waitMs?: number;
  errorBodyPreview?: string | null;
}) {
  await recordApp({
    level: input.level,
    service: "ai.web_search",
    message: input.message,
    actorId: input.context.actorId,
    metadata: {
      event: input.event,
      provider: "deepseek",
      endpoint: "tools/search",
      status: input.status,
      attempt: input.attempt,
      maxAttempts: MAX_ATTEMPTS,
      willRetry: input.event === "rate_limited" || input.event === "transient_error",
      queryLength: input.query.length,
      queryPreview: input.query.slice(0, 128),
      source: input.context.source ?? null,
      retryAfterMs: input.retryAfterMs ?? null,
      waitMs: input.waitMs ?? null,
      errorBodyPreview: input.errorBodyPreview ?? null,
    },
  });
}

export async function searchWeb(query: string, context: SearchWebContext = {}) {
  const apiKey = process.env.DEEPSEEK_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("DEEPSEEK_API_KEY is required for web search.");
  }

  let lastStatus = 0;

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const response = await fetch(SEARCH_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ query, count: 8 }),
    });

    if (response.ok) {
      if (attempt > 0) {
        await logDeepSeekSearch({
          level: "info",
          message: "DeepSeek search succeeded after rate limit or transient errors",
          event: "rate_limit_recovered",
          status: 200,
          attempt: attempt + 1,
          query,
          context,
        });
      }

      const body = (await response.json()) as { results?: DeepSeekSearchResult[] };
      const results = (body.results ?? []).flatMap((result) => {
        if (!result.url || !result.title) return [];
        return [
          {
            title: result.title,
            url: result.url,
            siteName: result.site_name ?? null,
            date: result.date ?? null,
            snippet: result.snippet ?? "",
            summary: result.summary ?? "",
          },
        ];
      });

      return {
        query,
        sources: results.map((result) => ({
          type: "url" as const,
          url: result.url,
          title: result.title,
        })),
        results,
      };
    }

    lastStatus = response.status;
    const errorBodyPreview = await readErrorBody(response);
    const retryAfterHeader = response.headers.get("Retry-After");
    const retryAfterMs = parseRetryAfterMs(retryAfterHeader);

    const canRetry = isDeepSeekSearchRetryable(response.status) && attempt < MAX_ATTEMPTS - 1;
    const waitMs = canRetry ? retryWaitMs(attempt, retryAfterHeader) : undefined;

    if (response.status === 429) {
      await logDeepSeekSearch({
        level: canRetry ? "warn" : "error",
        message: canRetry
          ? "DeepSeek search rate limited; retrying"
          : "DeepSeek search rate limit exhausted after retries",
        event: canRetry ? "rate_limited" : "rate_limit_exhausted",
        status: 429,
        attempt: attempt + 1,
        query,
        context,
        retryAfterMs,
        waitMs,
        errorBodyPreview,
      });
    } else if (isDeepSeekSearchRetryable(response.status)) {
      await logDeepSeekSearch({
        level: canRetry ? "warn" : "error",
        message: canRetry
          ? `DeepSeek search transient error (${response.status}); retrying`
          : `DeepSeek search failed after retries (${response.status})`,
        event: canRetry ? "transient_error" : "transient_error_exhausted",
        status: response.status,
        attempt: attempt + 1,
        query,
        context,
        retryAfterMs,
        waitMs,
        errorBodyPreview,
      });
    } else {
      await logDeepSeekSearch({
        level: "error",
        message: `DeepSeek search request failed (${response.status})`,
        event: "http_error",
        status: response.status,
        attempt: attempt + 1,
        query,
        context,
        errorBodyPreview,
      });
    }

    if (!canRetry) {
      break;
    }

    await sleep(waitMs!);
  }

  throw new Error(`DeepSeek search failed (${lastStatus}).`);
}
