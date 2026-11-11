import { afterEach, describe, expect, it, vi } from "vitest";

import { fetchWithPublicRedirects } from "@/lib/site-context/source-fetch";

describe("fetchWithPublicRedirects", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("rejects a redirect onto a private host", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(null, { status: 302, headers: { location: "http://localhost/secret" } })),
    );
    await expect(fetchWithPublicRedirects("https://news.example/story", { timeoutMs: 5_000 })).rejects.toThrow(
      /not a public web page/,
    );
  });

  it("follows a public redirect", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: string | URL) => {
        const url = String(input);
        if (url.includes("start")) {
          return new Response(null, { status: 302, headers: { location: "https://news.example/final" } });
        }
        return new Response("<html><body>ok</body></html>", {
          status: 200,
          headers: { "content-type": "text/html" },
        });
      }),
    );
    const { finalUrl, response } = await fetchWithPublicRedirects("https://news.example/start", { timeoutMs: 5_000 });
    expect(response.status).toBe(200);
    expect(finalUrl.hostname).toBe("news.example");
  });
});
