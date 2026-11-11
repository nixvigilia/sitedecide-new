import { assertPublicUrl } from "@/lib/site-context/source-page";

/**
 * Shared headers for probe and full fetch. DNS rebinding is only partly mitigated on serverless:
 * each redirect hop is checked with assertPublicUrl (no IP literals or internal hostnames).
 */
export const SOURCE_USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

export const SOURCE_ACCEPT =
  "text/html,application/xhtml+xml,application/pdf,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,*/*";

export const PROBE_TIMEOUT_MS = 10_000;
export const SOURCE_FETCH_TIMEOUT_MS = 20_000;

const MAX_REDIRECTS = 5;

export function sourceRequestHeaders(): HeadersInit {
  return {
    "User-Agent": SOURCE_USER_AGENT,
    Accept: SOURCE_ACCEPT,
  };
}

export type PublicFetchResult = {
  response: Response;
  finalUrl: URL;
};

function nextUrl(current: URL, location: string) {
  return assertPublicUrl(new URL(location, current).toString());
}

/** GET with manual redirects. Every hop and the final URL must pass assertPublicUrl. */
export async function fetchWithPublicRedirects(
  raw: string,
  options: { timeoutMs: number },
): Promise<PublicFetchResult> {
  let current = assertPublicUrl(raw);
  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    const response = await fetch(current, {
      method: "GET",
      redirect: "manual",
      signal: AbortSignal.timeout(options.timeoutMs),
      headers: sourceRequestHeaders(),
    });
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      await response.body?.cancel().catch(() => undefined);
      if (!location) throw new Error("The source page redirected without a location.");
      if (hop === MAX_REDIRECTS) throw new Error("The source page redirected too many times.");
      current = nextUrl(current, location);
      continue;
    }
    const finalUrl = assertPublicUrl(response.url || current.toString());
    return { response, finalUrl };
  }
  throw new Error("The source page redirected too many times.");
}
