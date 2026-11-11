import { generateText } from "ai";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { marketSearchQueries, researchMarketOpportunity } from "@/lib/ai/agents/market-opportunity-researcher";

vi.mock("@/lib/logging/record", () => ({ recordApp: vi.fn() }));
vi.mock("@/lib/ai/models", () => ({ getChatModel: () => ({}) }));
vi.mock("@/lib/ai/web-search", () => ({
  hasDeepSeekSearch: vi.fn(() => true),
  searchWeb: vi.fn(),
}));
vi.mock("@/lib/mapbox/search", () => ({ reverseGeocodeAdmin: vi.fn() }));
vi.mock("@/lib/site-context/source-probe", () => ({
  filterReachableUrls: vi.fn(async (urls: string[]) => urls),
}));
vi.mock("@/lib/site-context/source-document", () => ({ fetchReadableSource: vi.fn() }));
vi.mock("ai", () => ({
  generateText: vi.fn(),
  Output: { object: (schema: unknown) => schema },
}));

const { searchWeb } = await import("@/lib/ai/web-search");
const { reverseGeocodeAdmin } = await import("@/lib/mapbox/search");
const { fetchReadableSource } = await import("@/lib/site-context/source-document");

const site = { label: "357 Emilio Aguinaldo Hwy, Imus City", latitude: 14.39, longitude: 120.93 };

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(reverseGeocodeAdmin).mockResolvedValue({
    countryCode: "PH",
    country: "Philippines",
    names: ["Imus", "Cavite"],
    label: "Imus, Cavite, Philippines",
  });
  vi.mocked(searchWeb).mockResolvedValue({
    query: "tourism",
    sources: [],
    results: [{ title: "DOT", url: "https://tourism.gov.ph/imus", siteName: null, date: null, snippet: "visitors", summary: "" }],
  });
  vi.mocked(fetchReadableSource).mockResolvedValue({
    url: "https://tourism.gov.ph/imus",
    hostname: "tourism.gov.ph",
    title: "Visitors",
    publishedAt: null,
    text: "imus city tourism. no occupancy or revenue is stated here at all.",
  });
});

describe("marketSearchQueries", () => {
  it("asks for visitor evidence for a hotel and stays within three searches", () => {
    const queries = marketSearchQueries({ place: "Imus Cavite", country: "Philippines", businessCategoryId: "hotel" });
    expect(queries.length).toBeLessThanOrEqual(3);
    expect(queries.join(" ")).toMatch(/visitor|tourism/i);
  });
});

describe("researchMarketOpportunity", () => {
  it("does not keep a revenue figure the page does not state", async () => {
    vi.mocked(generateText).mockResolvedValue({
      output: {
        findings: [
          {
            category: "visitor_arrivals",
            finding: "The hotel would earn 9000000 pesos.",
            value: 9000000,
            unit: "PHP",
            geography: "Imus",
            period: "2024",
            publisher: "DOT",
            url: "https://tourism.gov.ph/imus",
            title: "Visitors",
            publicationDate: null,
            statedAsEstimate: false,
            quote: null,
            limitations: [],
          },
        ],
        notFound: [],
      },
    } as never);
    const research = await researchMarketOpportunity({ site, businessCategoryId: "hotel" });
    expect(research.outcome).toBe("completed");
    expect(research.findings).toHaveLength(0);
    expect(research.gaps.join(" ")).toMatch(/not a finding that hotel demand is absent/i);
    expect(vi.mocked(searchWeb).mock.calls.length).toBeLessThanOrEqual(3);
  });

  it("reports a failed lookup instead of an empty opportunity", async () => {
    vi.mocked(searchWeb).mockRejectedValue(new Error("down"));
    const research = await researchMarketOpportunity({ site, businessCategoryId: "hotel" });
    expect(research.outcome).toBe("failed");
    expect(research.findings).toHaveLength(0);
    expect(research.gaps.join(" ")).toMatch(/did not finish/);
  });
});
