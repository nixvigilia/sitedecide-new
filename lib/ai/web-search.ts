import "server-only";

const SEARCH_URL = "https://api.deepseek.com/v1/tools/search";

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

export async function searchWeb(query: string) {
  const apiKey = process.env.DEEPSEEK_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("DEEPSEEK_API_KEY is required for web search.");
  }

  const response = await fetch(SEARCH_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ query, count: 8 }),
  });

  if (!response.ok) {
    throw new Error(`DeepSeek search failed (${response.status}).`);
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
