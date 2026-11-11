import "@/lib/data/mock-ph-barangay-prisma";

import { generateText } from "ai";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { resetPhBarangayCacheForTests } from "@/lib/data/barangay";

import { demographicsLookupFailed } from "@/lib/ai/schemas/research-finding";
import type { SourcePage } from "@/lib/site-context/source-page";
import { UnreadableSourceError } from "@/lib/site-context/source-document";

vi.mock("@/lib/logging/record", () => ({ recordApp: vi.fn() }));
vi.mock("@/lib/ai/models", () => ({ getChatModel: () => ({}) }));
vi.mock("@/lib/ai/web-search", () => ({
  hasDeepSeekSearch: vi.fn(() => true),
  searchWeb: vi.fn(),
}));
vi.mock("@/lib/mapbox/search", () => ({ reverseGeocodeAdmin: vi.fn() }));
vi.mock("@/lib/site-context/us-census", () => ({
  hasUsCensusKey: vi.fn(() => true),
  fetchUsCensusDemographics: vi.fn(),
}));
vi.mock("@/lib/site-context/source-probe", () => ({
  filterReachableUrls: vi.fn(async (urls: string[]) => urls),
}));
vi.mock("@/lib/site-context/source-document", async () => {
  const actual = await vi.importActual<typeof import("@/lib/site-context/source-document")>(
    "@/lib/site-context/source-document",
  );
  return { ...actual, fetchReadableSource: vi.fn() };
});
vi.mock("ai", () => ({
  generateText: vi.fn(),
  Output: { object: (schema: unknown) => schema },
}));

const { researchDemographics } = await import("@/lib/ai/agents/demographics-researcher");
const { searchWeb } = await import("@/lib/ai/web-search");
const { reverseGeocodeAdmin } = await import("@/lib/mapbox/search");
const { fetchUsCensusDemographics, hasUsCensusKey } = await import("@/lib/site-context/us-census");
const { fetchReadableSource } = await import("@/lib/site-context/source-document");

const phSite = { label: "Anabu II-A, Imus City", latitude: 14.386, longitude: 120.936 };
const ukSite = { label: "Manchester city centre", latitude: 53.48, longitude: -2.24 };

const phAdmin = {
  countryCode: "PH",
  country: "Philippines",
  names: ["Anabu II-A", "Imus", "Cavite"],
  label: "Imus, Cavite, Philippines",
};

const ukAdmin = {
  countryCode: "GB",
  country: "United Kingdom",
  names: ["Manchester"],
  label: "Manchester, United Kingdom",
};

function page(url: string, text: string): SourcePage {
  return {
    url,
    hostname: new URL(url).hostname,
    title: "Population release",
    publishedAt: null,
    text: text.toLowerCase(),
  };
}

function candidate(overrides: Record<string, unknown>) {
  return {
    category: "population",
    indicator: "population_count",
    finding: "Manchester had 552000 residents in 2021.",
    value: 552000,
    unit: "residents",
    populationDefinition: "residents",
    geographyName: "Manchester",
    geographyLevel: "city",
    publisher: "Office for National Statistics",
    url: "https://www.ons.gov.uk/manchester",
    title: "Census",
    referenceYear: 2021,
    publicationDate: null,
    limitations: [],
    statedAsEstimate: false,
    quote: null,
    ...overrides,
  };
}

function mockUkWebPipeline() {
  vi.mocked(reverseGeocodeAdmin).mockResolvedValue(ukAdmin);
  vi.mocked(searchWeb).mockResolvedValue({
    query: "population",
    sources: [],
    results: [
      {
        title: "Manchester population",
        url: "https://www.ons.gov.uk/manchester",
        siteName: "ONS",
        date: null,
        snippet: "census population",
        summary: "",
      },
    ],
  });
  vi.mocked(fetchReadableSource).mockResolvedValue(
    page(
      "https://www.ons.gov.uk/manchester",
      "Census of Population. Manchester had 552,000 residents in 2021.",
    ),
  );
  vi.mocked(generateText).mockResolvedValue({
    output: { findings: [candidate({})], notFound: [] },
  } as never);
}

beforeEach(() => {
  resetPhBarangayCacheForTests();
  vi.clearAllMocks();
  vi.mocked(hasUsCensusKey).mockReturnValue(true);
  vi.mocked(reverseGeocodeAdmin).mockResolvedValue(phAdmin);
});

describe("researchDemographics (Philippines)", () => {
  it("loads bundled PSA data without web search or page fetch", async () => {
    const research = await researchDemographics({ site: phSite, businessCategoryId: null });
    expect(searchWeb).not.toHaveBeenCalled();
    expect(fetchReadableSource).not.toHaveBeenCalled();
    expect(generateText).not.toHaveBeenCalled();
    expect(demographicsLookupFailed(research)).toBe(false);
    expect(research.findings.some((finding) => finding.category === "population" && finding.value === 3555)).toBe(
      true,
    );
    expect(research.gaps.some((gap) => gap.includes("Age, poverty, unemployment"))).toBe(true);
  });

  it("adds preferred category gaps for a café without searching the web", async () => {
    const research = await researchDemographics({ site: phSite, businessCategoryId: "cafe" });
    expect(searchWeb).not.toHaveBeenCalled();
    expect(research.gaps.some((gap) => gap.toLowerCase().includes("daytime population"))).toBe(true);
  });
});

describe("researchDemographics (web)", () => {
  beforeEach(() => {
    mockUkWebPipeline();
  });

  it("asks published pages before reading a verified figure", async () => {
    const research = await researchDemographics({ site: ukSite, businessCategoryId: null });
    const queries = vi.mocked(searchWeb).mock.calls.map((call) => call[0]);
    expect(queries.join("\n")).not.toContain("site:");
    expect(queries[0]).toContain("population");
    expect(research.findings).toHaveLength(1);
    expect(research.findings[0]).toMatchObject({
      category: "population",
      value: 552000,
      evidence: "measured",
      confidence: "high",
    });
    expect(research.findings[0].limitations[0]).toMatch(/not customer demand/);
  });

  it("keeps both figures when two sources disagree", async () => {
    vi.mocked(searchWeb).mockResolvedValue({
      query: "population",
      sources: [],
      results: [
        {
          title: "ONS",
          url: "https://www.ons.gov.uk/manchester",
          siteName: null,
          date: null,
          snippet: "population",
          summary: "",
        },
        {
          title: "City population",
          url: "https://example.com/manchester",
          siteName: null,
          date: null,
          snippet: "population",
          summary: "",
        },
      ],
    });
    vi.mocked(fetchReadableSource).mockImplementation(async (url: string) => {
      if (url.includes("example.com")) {
        return page("https://example.com/manchester", "Manchester had 560,000 residents in 2021.");
      }
      return page("https://www.ons.gov.uk/manchester", "Manchester had 552,000 residents in 2021.");
    });
    vi.mocked(generateText).mockResolvedValue({
      output: {
        findings: [
          candidate({}),
          candidate({
            finding: "Manchester had 560000 residents in 2021.",
            value: 560000,
            publisher: "Example",
            url: "https://example.com/manchester",
          }),
        ],
        notFound: [],
      },
    } as never);
    const research = await researchDemographics({ site: ukSite, businessCategoryId: null });
    expect(research.findings.map((finding) => finding.value).sort()).toEqual([552000, 560000]);
    expect(research.contradictions).toHaveLength(1);
  });

  it("marks an old reference year as not current", async () => {
    vi.mocked(fetchReadableSource).mockResolvedValue(
      page("https://www.ons.gov.uk/manchester", "Manchester had 552,000 residents in 1991."),
    );
    vi.mocked(generateText).mockResolvedValue({
      output: {
        findings: [candidate({ referenceYear: 1991, finding: "Manchester had 552000 residents in 1991." })],
        notFound: [],
      },
    } as never);
    const research = await researchDemographics({ site: ukSite, businessCategoryId: null });
    expect(research.findings[0].confidence).toBe("low");
    expect(research.findings[0].limitations.join(" ")).toMatch(/not a current count/);
  });

  it("records an inaccessible PDF instead of saying nothing is published", async () => {
    vi.mocked(searchWeb).mockResolvedValue({
      query: "population",
      sources: [],
      results: [
        {
          title: "Census PDF",
          url: "https://www.ons.gov.uk/manchester.pdf",
          siteName: null,
          date: null,
          snippet: "population census",
          summary: "",
        },
      ],
    });
    vi.mocked(fetchReadableSource).mockRejectedValue(new UnreadableSourceError("the PDF could not be read."));
    const research = await researchDemographics({ site: ukSite, businessCategoryId: null });
    expect(generateText).not.toHaveBeenCalled();
    expect(research.gapDetails?.every((gap) => gap.kind === "unreadable_source")).toBe(true);
    expect(demographicsLookupFailed(research)).toBe(false);
  });

  it("fails when every search errors", async () => {
    vi.mocked(searchWeb).mockRejectedValue(new Error("DeepSeek search failed (429)."));
    const research = await researchDemographics({ site: ukSite, businessCategoryId: null });
    expect(generateText).not.toHaveBeenCalled();
    expect(demographicsLookupFailed(research)).toBe(true);
  });

  it("does not give a non-statistical government page the confidence of a census release", async () => {
    vi.mocked(searchWeb).mockResolvedValue({
      query: "population",
      sources: [],
      results: [
        {
          title: "Road budget",
          url: "https://www.gov.uk/road-budget",
          siteName: null,
          date: null,
          snippet: "road budget",
          summary: "",
        },
      ],
    });
    vi.mocked(fetchReadableSource).mockResolvedValue(
      page("https://www.gov.uk/road-budget", "Manchester road budget lists 552000 pounds for 2021."),
    );
    vi.mocked(generateText).mockResolvedValue({
      output: { findings: [candidate({ url: "https://www.gov.uk/road-budget" })], notFound: [] },
    } as never);
    const research = await researchDemographics({ site: ukSite, businessCategoryId: null });
    expect(research.findings[0]).toMatchObject({ evidence: "researched", confidence: "low" });
  });
});

describe("researchDemographics (United States)", () => {
  it("uses the Census Bureau and does not search the web", async () => {
    vi.mocked(reverseGeocodeAdmin).mockResolvedValue({
      countryCode: "US",
      country: "United States",
      names: ["San Francisco"],
      label: "San Francisco, United States",
    });
    vi.mocked(fetchUsCensusDemographics).mockResolvedValue({
      findings: [
        {
          id: "census-1",
          category: "population",
          finding: "Census Tract 166 had a total population of 4,200 residents.",
          value: 4200,
          unit: "residents",
          geography: { name: "Census Tract 166", level: "census_tract" },
          evidence: "estimated",
          confidence: "high",
          limitations: ["American Community Survey estimate."],
          sourceIds: ["src-census"],
        },
      ],
      sources: [],
      gaps: ["Daytime population is not published in the American Community Survey."],
    });
    const research = await researchDemographics({ site: ukSite, businessCategoryId: "cafe" });
    expect(searchWeb).not.toHaveBeenCalled();
    expect(research.findings[0].category).toBe("population");
  });

  it("does not fall back to web pages when the Census key is missing", async () => {
    vi.mocked(reverseGeocodeAdmin).mockResolvedValue({
      countryCode: "US",
      country: "United States",
      names: ["San Francisco"],
      label: "San Francisco, United States",
    });
    vi.mocked(hasUsCensusKey).mockReturnValue(false);
    const research = await researchDemographics({ site: ukSite, businessCategoryId: null });
    expect(searchWeb).not.toHaveBeenCalled();
    expect(fetchUsCensusDemographics).not.toHaveBeenCalled();
    expect(demographicsLookupFailed(research)).toBe(true);
  });
});
