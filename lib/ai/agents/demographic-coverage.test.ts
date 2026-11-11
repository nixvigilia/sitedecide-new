import { describe, expect, it } from "vitest";

import {
  demographicConfidence,
  demographicFocus,
  demographicSearchQueries,
  leadingSearchResults,
  scoreDemographicCandidate,
  selectDemographicPages,
} from "@/lib/ai/agents/demographic-coverage";
import type { AdminArea } from "@/lib/mapbox/search";

const imus: AdminArea = {
  countryCode: "PH",
  country: "Philippines",
  names: ["Anabu II-A", "Imus", "Cavite"],
  label: "Imus, Cavite, Philippines",
};

describe("demographicSearchQueries", () => {
  it("uses a general census query and does not restrict the search to a statistics-office site", () => {
    const queries = demographicSearchQueries({ admin: imus, siteLabel: "Anabu II-A, Imus City" });
    expect(queries.join("\n")).not.toContain("site:");
    expect(queries.join("\n")).not.toContain("scene.ph");
    expect(queries[0]).toContain("population census");
    expect(queries[0]).toContain("Philippines");
    expect(queries).toHaveLength(2);
  });

  it("does not add a site: query for other statistics offices", () => {
    const queries = demographicSearchQueries({
      admin: { countryCode: "GB", country: "United Kingdom", names: ["Manchester"], label: "Manchester" },
      siteLabel: "Manchester",
    });
    expect(queries.every((query) => !query.includes("site:"))).toBe(true);
    expect(queries[0]).toContain("population census");
    expect(queries[0]).toContain("United Kingdom");
  });

  it("uses a country-level official query when no statistics host is preselected", () => {
    const queries = demographicSearchQueries({
      admin: { countryCode: "KE", country: "Kenya", names: ["Nairobi"], label: "Nairobi, Kenya" },
      siteLabel: "Nairobi",
    });
    expect(queries.every((query) => !query.includes("site:"))).toBe(true);
    expect(queries.join(" ")).toMatch(/Kenya/);
    expect(queries.join(" ")).toMatch(/official statistics/);
  });

  it("adds one supplement for a café and not a fourth search", () => {
    const queries = demographicSearchQueries({
      admin: imus,
      siteLabel: "Anabu II-A, Imus City",
      businessCategoryId: "cafe",
    });
    expect(queries).toHaveLength(3);
    expect(queries.some((query) => query.includes("daytime population"))).toBe(true);
  });
});

describe("scoreDemographicCandidate", () => {
  it("opens secondary compilers and international series before national statistics offices", () => {
    const ranked = [
      { url: "https://philatlas.com/luzon/r04a/cavite/imus.html", title: "Imus", snippet: "population" },
      { url: "https://psa.gov.ph/classification/psgc/barangays", title: "Census", snippet: "population" },
      { url: "https://data.worldbank.org/indicator/SP.POP.TOTL", title: "Population, total", snippet: "population" },
      { url: "https://quezoncity.gov.ph/reports", title: "Census of Population", snippet: "household" },
      { url: "https://example.com/news", title: "Imus grows", snippet: "population" },
    ].sort((a, b) => scoreDemographicCandidate(b, "PH") - scoreDemographicCandidate(a, "PH"));
    const hosts = ranked.map((item) => new URL(item.url).hostname);
    expect(hosts[0]).toBe("philatlas.com");
    const firstGov = Math.min(hosts.indexOf("psa.gov.ph"), hosts.indexOf("quezoncity.gov.ph"));
    expect(hosts.indexOf("data.worldbank.org")).toBeLessThan(firstGov);
    expect(hosts.indexOf("example.com")).toBeLessThan(firstGov);
  });

  it("does not rank a government page above a secondary compiler when it is not statistical", () => {
    const tourism = scoreDemographicCandidate(
      { url: "https://tourism.gov.ph/campaign", title: "Visit the Philippines", snippet: "beaches and festivals" },
      "PH",
    );
    const philatlas = scoreDemographicCandidate(
      { url: "https://www.citypopulation.de/en/philippines/imus/", title: "Imus", snippet: "population" },
      "PH",
    );
    expect(philatlas).toBeGreaterThan(tourism);
  });
});

describe("leadingSearchResults", () => {
  it("reads the open census results before a site-limited query", () => {
    const picked = leadingSearchResults(
      [
        {
          query: "Anabu Imus population site:psa.gov.ph",
          results: [{ url: "https://psa.gov.ph/contents.pdf" }, { url: "https://psa.gov.ph/other.pdf" }],
        },
        {
          query: "Anabu Imus population census",
          results: [
            { url: "https://www.philatlas.com/luzon/r04a/cavite/imus/anabu-i-b.html" },
            { url: "https://www.citypopulation.de/en/philippines/imus/042109029__anabu_i_b/" },
            { url: "https://www.philatlas.com/luzon/r04a/cavite/imus.html" },
            { url: "https://example.com/news" },
          ],
        },
      ],
      4,
    ).map((result) => result.url);
    expect(picked).toEqual([
      "https://www.philatlas.com/luzon/r04a/cavite/imus/anabu-i-b.html",
      "https://www.citypopulation.de/en/philippines/imus/042109029__anabu_i_b/",
      "https://www.philatlas.com/luzon/r04a/cavite/imus.html",
      "https://example.com/news",
    ]);
  });
});

describe("selectDemographicPages", () => {
  it("opens a compiler before the national statistics office and one host at a time", () => {
    const pages = [
      { url: "https://philatlas.com/a" },
      { url: "https://philatlas.com/b" },
      { url: "https://philatlas.com/c" },
      { url: "https://philatlas.com/d" },
      { url: "https://philatlas.com/e" },
      { url: "https://psa.gov.ph/imus" },
    ];
    const selected = selectDemographicPages(pages, "PH", 6).map((page) => page.url);
    expect(selected[0]).toBe("https://philatlas.com/a");
    expect(selected.includes("https://psa.gov.ph/imus")).toBe(true);
    expect(selected.indexOf("https://psa.gov.ph/imus")).toBeGreaterThan(selected.indexOf("https://philatlas.com/a"));
  });
});

describe("demographicFocus", () => {
  it("prioritizes café, childcare, clinic, and gym indicators", () => {
    expect(demographicFocus("cafe").categories.slice(0, 4)).toEqual([
      "age",
      "daytime_population",
      "households",
      "population_density",
    ]);
    expect(demographicFocus("childcare").categories.slice(0, 4)).toEqual([
      "households",
      "age",
      "population_growth",
      "population",
    ]);
    expect(demographicFocus("medical_clinic").categories.slice(0, 4)).toEqual([
      "age",
      "population",
      "population_density",
      "households",
    ]);
    expect(demographicFocus("gym").categories.slice(0, 4)).toEqual([
      "age",
      "household_income",
      "population_density",
      "population",
    ]);
  });

  it("lets the question name an indicator without dropping the business profile", () => {
    const focus = demographicFocus("cafe", "what is the poverty rate nearby");
    expect(focus.categories[0]).toBe("poverty");
    expect(focus.categories).toContain("daytime_population");
  });

  it("does not treat an internet café as a coffee shop", () => {
    expect(demographicFocus("internet_cafe").profileId).toBeNull();
  });
});

describe("demographicConfidence", () => {
  it("keeps a current national release high, a secondary compiler medium, and an old figure low", () => {
    expect(
      demographicConfidence({
        tier: "national_statistics",
        referenceYear: 2020,
        statisticalPublication: true,
        nowYear: 2026,
      }),
    ).toBe("high");
    expect(
      demographicConfidence({
        tier: "secondary",
        referenceYear: 2020,
        statisticalPublication: false,
        nowYear: 2026,
      }),
    ).toBe("medium");
    expect(
      demographicConfidence({
        tier: "national_statistics",
        referenceYear: 2000,
        statisticalPublication: true,
        nowYear: 2026,
      }),
    ).toBe("low");
    expect(
      demographicConfidence({
        tier: "local_government",
        referenceYear: 2020,
        statisticalPublication: false,
        nowYear: 2026,
      }),
    ).toBe("low");
  });
});
