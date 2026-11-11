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

const site = { label: "Anabu II-A, Imus City", latitude: 14.386, longitude: 120.936 };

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
    finding: "Imus had 496794 residents in 2020.",
    value: 496794,
    unit: "residents",
    populationDefinition: "residents",
    geographyName: "Imus",
    geographyLevel: "city",
    publisher: "Philippine Statistics Authority",
    url: "https://psa.gov.ph/imus",
    title: "Census",
    referenceYear: 2020,
    publicationDate: null,
    limitations: [],
    statedAsEstimate: false,
    quote: null,
    ...overrides,
  };
}

beforeEach(() => {
  resetPhBarangayCacheForTests();
  vi.clearAllMocks();
  vi.mocked(hasUsCensusKey).mockReturnValue(true);
  vi.mocked(reverseGeocodeAdmin).mockResolvedValue({
    countryCode: "PH",
    country: "Philippines",
    names: ["Anabu II-A", "Imus", "Cavite"],
    label: "Imus, Cavite, Philippines",
  });
  vi.mocked(searchWeb).mockResolvedValue({
    query: "population",
    sources: [],
    results: [
      { title: "Imus population", url: "https://psa.gov.ph/imus", siteName: "PSA", date: null, snippet: "census population", summary: "" },
    ],
  });
  vi.mocked(fetchReadableSource).mockResolvedValue(
    page("https://psa.gov.ph/imus", "Census of Population and Housing. Imus had 496,794 residents in 2020."),
  );
  vi.mocked(generateText).mockResolvedValue({
    output: { findings: [candidate({})], notFound: [] },
  } as never);
});

describe("researchDemographics", () => {
  it("asks published pages before reading a verified figure", async () => {
    const research = await researchDemographics({ site, businessCategoryId: null });
    const queries = vi.mocked(searchWeb).mock.calls.map((call) => call[0]);
    expect(queries.join("\n")).not.toContain("site:");
    expect(queries[0]).toContain("population census");
    expect(research.findings).toHaveLength(1);
    expect(research.findings[0]).toMatchObject({
      category: "population",
      value: 496794,
      evidence: "measured",
      confidence: "high",
    });
    expect(research.findings[0].limitations[0]).toMatch(/not customer demand/);
  });

  it("uses the Census Bureau for a United States pin and does not search the web", async () => {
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
    const research = await researchDemographics({ site, businessCategoryId: "cafe" });
    expect(searchWeb).not.toHaveBeenCalled();
    expect(research.findings[0].category).toBe("population");
    expect(research.gaps.some((gap) => gap.toLowerCase().includes("households"))).toBe(true);
    expect(research.gaps.some((gap) => gap.toLowerCase().includes("daytime population is not published"))).toBe(true);
  });

  it("does not fall back to web pages when the Census key is missing", async () => {
    vi.mocked(reverseGeocodeAdmin).mockResolvedValue({
      countryCode: "US",
      country: "United States",
      names: ["San Francisco"],
      label: "San Francisco, United States",
    });
    vi.mocked(hasUsCensusKey).mockReturnValue(false);
    const research = await researchDemographics({ site, businessCategoryId: null });
    expect(searchWeb).not.toHaveBeenCalled();
    expect(fetchUsCensusDemographics).not.toHaveBeenCalled();
    expect(demographicsLookupFailed(research)).toBe(true);
  });

  it("keeps both figures when two sources disagree", async () => {
    vi.mocked(searchWeb).mockResolvedValue({
      query: "population",
      sources: [],
      results: [
        { title: "PSA", url: "https://psa.gov.ph/imus", siteName: null, date: null, snippet: "population", summary: "" },
        { title: "PhilAtlas", url: "https://philatlas.com/imus", siteName: null, date: null, snippet: "population", summary: "" },
      ],
    });
    vi.mocked(fetchReadableSource).mockImplementation(async (url: string) => {
      if (url.includes("philatlas")) {
        return page("https://philatlas.com/imus", "Imus had 500,000 residents in 2020.");
      }
      return page("https://psa.gov.ph/imus", "Census of Population and Housing. Imus had 496,794 residents in 2020.");
    });
    vi.mocked(generateText).mockResolvedValue({
      output: {
        findings: [
          candidate({}),
          candidate({
            finding: "Imus had 500000 residents in 2020.",
            value: 500000,
            publisher: "PhilAtlas",
            url: "https://philatlas.com/imus",
          }),
        ],
        notFound: [],
      },
    } as never);
    const research = await researchDemographics({ site, businessCategoryId: null });
    expect(research.findings.map((finding) => finding.value).sort()).toEqual([496794, 500000]);
    expect(research.contradictions).toHaveLength(1);
    expect(research.contradictions[0]).toMatch(/population count/);
    expect(research.contradictions[0]).not.toMatch(/same publisher/);
    expect(research.findings.find((finding) => finding.value === 500000)?.confidence).toBe("low");
    expect(research.findings.find((finding) => finding.value === 500000)?.evidence).toBe("researched");
  });

  it("marks an old reference year as not current", async () => {
    vi.mocked(fetchReadableSource).mockResolvedValue(
      page("https://psa.gov.ph/imus", "Census of Population and Housing. Imus had 496,794 residents in 2000."),
    );
    vi.mocked(generateText).mockResolvedValue({
      output: {
        findings: [candidate({ referenceYear: 2000, finding: "Imus had 496794 residents in 2000." })],
        notFound: [],
      },
    } as never);
    const research = await researchDemographics({ site, businessCategoryId: null });
    expect(research.findings[0].confidence).toBe("low");
    expect(research.findings[0].limitations.join(" ")).toMatch(/not a current count/);
  });

  it("asks a café lookup for daytime population and still rejects a figure the page does not state", async () => {
    vi.mocked(generateText).mockResolvedValue({
      output: { findings: [candidate({ value: 111111, finding: "Imus had 111111 residents." })], notFound: [] },
    } as never);
    const research = await researchDemographics({ site, businessCategoryId: "cafe" });
    const queries = vi.mocked(searchWeb).mock.calls.map((call) => call[0]);
    expect(queries.some((query) => query.includes("daytime population"))).toBe(true);
    const prompt = String(vi.mocked(generateText).mock.calls[0]?.[0] && (vi.mocked(generateText).mock.calls[0][0] as { prompt?: string }).prompt);
    expect(prompt).toContain("daytime_population");
    expect(prompt).toContain("psa.gov.ph");
    expect(research.findings).toHaveLength(1);
    expect(research.findings[0]).toMatchObject({ category: "population", value: 3555 });
    expect(research.gaps.some((gap) => gap.includes("does not state this figure"))).toBe(true);
  });

  it("records an inaccessible PDF or spreadsheet instead of saying nothing is published", async () => {
    vi.mocked(searchWeb).mockResolvedValue({
      query: "population",
      sources: [],
      results: [
        { title: "Census PDF", url: "https://psa.gov.ph/imus.pdf", siteName: null, date: null, snippet: "population census", summary: "" },
        { title: "Census workbook", url: "https://psa.gov.ph/imus.xlsx", siteName: null, date: null, snippet: "population", summary: "" },
      ],
    });
    vi.mocked(fetchReadableSource).mockImplementation(async (url: string) => {
      throw new UnreadableSourceError(
        url.endsWith(".xlsx") ? "the spreadsheet could not be read." : "the PDF could not be read.",
      );
    });
    const research = await researchDemographics({ site, businessCategoryId: null });
    expect(generateText).not.toHaveBeenCalled();
    expect(research.findings).toHaveLength(1);
    expect(research.findings[0]).toMatchObject({ category: "population", value: 3555, geography: { name: "Anabu II-A" } });
    expect(research.gapDetails?.every((gap) => gap.kind === "unreadable_source")).toBe(true);
    expect(demographicsLookupFailed(research)).toBe(false);
  });

  it("still returns bundled PSA population when search fails for a Philippine pin", async () => {
    vi.mocked(searchWeb).mockRejectedValue(new Error("DeepSeek search failed (429)."));
    const research = await researchDemographics({ site, businessCategoryId: null });
    expect(generateText).not.toHaveBeenCalled();
    expect(demographicsLookupFailed(research)).toBe(false);
    expect(research.findings[0]).toMatchObject({ category: "population", value: 3555 });
  });

  it("uses bundled PSA data when every source page fails to open", async () => {
    vi.mocked(fetchReadableSource).mockRejectedValue(new Error("The source page returned status 500."));
    const research = await researchDemographics({ site, businessCategoryId: null });
    expect(generateText).not.toHaveBeenCalled();
    expect(research.findings).toHaveLength(1);
    expect(research.findings[0].value).toBe(3555);
    expect(demographicsLookupFailed(research)).toBe(false);
  });

  it("does not give a non-statistical government page the confidence of a census release", async () => {
    vi.mocked(searchWeb).mockResolvedValue({
      query: "population",
      sources: [],
      results: [
        { title: "Road budget", url: "https://dpwh.gov.ph/budget", siteName: null, date: null, snippet: "road budget", summary: "" },
      ],
    });
    vi.mocked(fetchReadableSource).mockResolvedValue(
      page("https://dpwh.gov.ph/budget", "Imus road budget lists 496,794 pesos for 2020."),
    );
    const research = await researchDemographics({ site, businessCategoryId: null });
    expect(research.findings[0]).toMatchObject({ evidence: "researched", confidence: "low" });
  });
});
