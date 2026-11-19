import { describe, expect, it } from "vitest";

import {
  canReuseDemographicsResearch,
  demographicsSourceForCountry,
  messageAsksForDemographics,
  messageAsksToShowBarangays,
  otherSiteDemographicsNote,
} from "@/lib/ai/research-from-messages";

describe("demographicsSourceForCountry", () => {
  it("routes each country to the right demographics backend", () => {
    expect(demographicsSourceForCountry("US")).toBe("us-census");
    expect(demographicsSourceForCountry("PH")).toBe("ph-bundled");
    expect(demographicsSourceForCountry("GB")).toBe("web");
    expect(demographicsSourceForCountry(null)).toBe("web");
  });
});

describe("messageAsksToShowBarangays", () => {
  it("matches a request to show barangays", () => {
    expect(messageAsksToShowBarangays("show the brgys around this site")).toBe(true);
    expect(messageAsksToShowBarangays("which barangays are within 1 km")).toBe(true);
  });

  it("does not match a population question that never asks to map them", () => {
    expect(messageAsksToShowBarangays("what is the barangay population")).toBe(false);
  });
});

describe("messageAsksForDemographics", () => {
  it("matches a request for the people around the locked site", () => {
    expect(messageAsksForDemographics("i need the demographics around this site")).toBe(true);
    expect(messageAsksForDemographics("What is the median household income here?")).toBe(true);
  });

  it("does not match a competitor or travel question", () => {
    expect(messageAsksForDemographics("What hotels are nearby?")).toBe(false);
    expect(messageAsksForDemographics("How long is the drive from the airport?")).toBe(false);
  });
});

describe("canReuseDemographicsResearch", () => {
  const site = { label: "357 Emilio Aguinaldo Hwy", latitude: 14.39, longitude: 120.93 };

  it("reuses confirmed figures for the same pin", () => {
    expect(
      canReuseDemographicsResearch({ site, findings: [{ id: "finding-1" }], gaps: [] }, site, false),
    ).toBe(true);
  });

  it("runs again when the stored lookup failed or the pin moved", () => {
    expect(
      canReuseDemographicsResearch(
        {
          site,
          findings: [],
          gaps: ["Published demographic statistics could not be researched right now."],
        },
        site,
        false,
      ),
    ).toBe(false);
    expect(
      canReuseDemographicsResearch(
        { site, findings: [{ id: "finding-1" }], gaps: [] },
        { latitude: 14.5, longitude: 121 },
        false,
      ),
    ).toBe(false);
  });
});

describe("otherSiteDemographicsNote", () => {
  const locked = { label: "1200 E Fletcher Ave, Tampa", latitude: 28.07, longitude: -82.43 };

  it("stays quiet when the stored research is this target location", () => {
    expect(otherSiteDemographicsNote(locked, locked)).toBeNull();
    expect(otherSiteDemographicsNote(null, locked)).toBeNull();
  });

  it("names the earlier place when the target location moved", () => {
    const note = otherSiteDemographicsNote(
      { label: "Census tract site", latitude: 27.95, longitude: -82.46 },
      locked,
    );
    expect(note).toContain("target location changed");
    expect(note).toContain("do not name the earlier place");
    expect(note).not.toContain("Census tract site");
  });
});
