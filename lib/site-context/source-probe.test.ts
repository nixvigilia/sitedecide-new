import { afterEach, describe, expect, it, vi } from "vitest";

import { filterReachableUrls, probeStatusReachable } from "@/lib/site-context/source-probe";

describe("probeStatusReachable", () => {
  it("keeps only successful responses", () => {
    expect(probeStatusReachable(200)).toBe(true);
    expect(probeStatusReachable(403)).toBe(false);
    expect(probeStatusReachable(404)).toBe(false);
    expect(probeStatusReachable(429)).toBe(false);
    expect(probeStatusReachable(503)).toBe(false);
  });
});

describe("filterReachableUrls", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("keeps ranking order and drops blocked urls", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: string | URL) => {
        const url = String(input);
        const status = url.includes("blocked") ? 403 : 200;
        return new Response(null, { status, headers: { "content-type": "text/html" } });
      }),
    );
    const urls = await filterReachableUrls([
      "https://blocked.example/a",
      "https://ok.example/b",
      "https://ok.example/c",
    ]);
    expect(urls).toEqual(["https://ok.example/b", "https://ok.example/c"]);
  });
});
