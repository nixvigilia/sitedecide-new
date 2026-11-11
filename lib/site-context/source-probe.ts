import { fetchWithPublicRedirects, PROBE_TIMEOUT_MS } from "@/lib/site-context/source-fetch";

const PROBE_CONCURRENCY = 5;

export type ProbeResult = {
  ok: boolean;
  status: number | null;
};

/** 2xx only. 404, 410, 401, 403, 408, 429, and 5xx are not opened. Probe success is not a full-fetch guarantee. */
export function probeStatusReachable(status: number) {
  return status >= 200 && status < 300;
}

export async function probeSourceUrl(raw: string): Promise<ProbeResult> {
  try {
    const { response } = await fetchWithPublicRedirects(raw, { timeoutMs: PROBE_TIMEOUT_MS });
    const status = response.status;
    await response.body?.cancel().catch(() => undefined);
    return { ok: probeStatusReachable(status), status };
  } catch {
    return { ok: false, status: null };
  }
}

/**
 * Probe URLs with a small worker pool. Survivors keep the input ranking order.
 * A 200 probe means reachable, not extracted or verified.
 */
export async function filterReachableUrls(urls: string[]): Promise<string[]> {
  if (urls.length === 0) return [];
  const results: ProbeResult[] = new Array(urls.length);
  let cursor = 0;

  async function worker() {
    for (;;) {
      const index = cursor;
      cursor += 1;
      if (index >= urls.length) return;
      results[index] = await probeSourceUrl(urls[index]!);
    }
  }

  const workers = Math.min(PROBE_CONCURRENCY, urls.length);
  await Promise.all(Array.from({ length: workers }, () => worker()));
  return urls.filter((_, index) => results[index]?.ok);
}
