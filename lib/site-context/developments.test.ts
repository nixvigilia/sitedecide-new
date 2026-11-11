import { describe, expect, it } from "vitest";

import {
  capStatusForTier,
  categorizeOsm,
  classifyOutlook,
  confidenceForTier,
  isGovernmentHost,
  osmStatus,
} from "@/lib/site-context/developments";
import { parseSourceHtml } from "@/lib/site-context/source-page";

const now = new Date("2026-11-05T00:00:00Z");

describe("classifyOutlook", () => {
  it("keeps a recent announcement as upcoming", () => {
    expect(classifyOutlook("announced", "2026-06-01T00:00:00Z", now)).toEqual({
      status: "announced",
      outlook: "upcoming",
    });
  });

  it("does not present an old proposal as upcoming", () => {
    expect(classifyOutlook("proposed", "2021-01-01T00:00:00Z", now)).toEqual({
      status: "unknown",
      outlook: "needs_verification",
    });
  });

  it("treats an undated announcement as needing verification", () => {
    expect(classifyOutlook("announced", null, now).outlook).toBe("needs_verification");
  });

  it("separates operational projects from future change", () => {
    expect(classifyOutlook("operational", null, now).outlook).toBe("existing");
  });

  it("keeps verified construction upcoming regardless of age", () => {
    expect(classifyOutlook("under_construction", "2020-01-01T00:00:00Z", now).outlook).toBe("upcoming");
  });
});

describe("source tiers", () => {
  it("does not let news alone confirm construction or approval", () => {
    expect(capStatusForTier("under_construction", "news")).toBe("announced");
    expect(capStatusForTier("approved", "news")).toBe("announced");
    expect(capStatusForTier("under_construction", "official")).toBe("under_construction");
  });

  it("gives high confidence only to official or mapped records with a location", () => {
    expect(confidenceForTier("mapped", true)).toBe("high");
    expect(confidenceForTier("official", false)).toBe("medium");
    expect(confidenceForTier("news", true)).toBe("low");
  });

  it("recognises government domains across countries", () => {
    expect(isGovernmentHost("www.dpwh.gov.ph")).toBe(true);
    expect(isGovernmentHost("www.gov.uk")).toBe(true);
    expect(isGovernmentHost("planning.go.jp")).toBe(true);
    expect(isGovernmentHost("news.example.com")).toBe(false);
    expect(isGovernmentHost("gov.example.com")).toBe(false);
  });
});

describe("OpenStreetMap features", () => {
  it("categorizes construction by what is being built", () => {
    expect(categorizeOsm({ highway: "construction", construction: "primary" })).toBe("transport");
    expect(categorizeOsm({ building: "construction", construction: "apartments" })).toBe("residential");
    expect(categorizeOsm({ construction: "hospital" })).toBe("institutional");
    expect(categorizeOsm({ landuse: "construction", construction: "retail" })).toBe("commercial");
    expect(categorizeOsm({ building: "construction" })).toBeNull();
  });

  it("maps lifecycle tags to statuses", () => {
    expect(osmStatus({ railway: "proposed" })).toBe("proposed");
    expect(osmStatus({ highway: "construction" })).toBe("under_construction");
  });
});

describe("parseSourceHtml", () => {
  it("reads the title, publication date, and visible text only", () => {
    const page = parseSourceHtml(
      `<html><head><title>New Mall &amp; Towers</title><meta property="article:published_time" content="2026-03-02T08:00:00Z"><script>var x = "Hidden Project";</script></head><body><p>The  Riverside   Mall opens in 2028.</p></body></html>`,
      new URL("https://news.example.com/a"),
    );
    expect(page.title).toBe("New Mall & Towers");
    expect(page.publishedAt).toBe("2026-03-02T08:00:00.000Z");
    expect(page.text).toContain("the riverside mall opens in 2028.");
    expect(page.text).not.toContain("hidden project");
  });

  it("keeps census table numbers with strip tags instead of article extraction", () => {
    const page = parseSourceHtml(
      `<html><body><table><tr><td>Manchester population census</td><td>552000</td></tr></table></body></html>`,
      new URL("https://stats.example/census"),
    );
    expect(page.extractionMethod).toBe("strip_tags");
    expect(page.text).toContain("552000");
  });
});
