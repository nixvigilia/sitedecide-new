import { describe, expect, it } from "vitest";

import { parseAcsRow, parseCensusGeographies } from "@/lib/site-context/us-census";

describe("parseCensusGeographies", () => {
  it("reads the tract and place that contain a coordinate", () => {
    const geo = parseCensusGeographies({
      result: {
        geographies: {
          "Census Tracts": [{ STATE: "06", COUNTY: "075", TRACT: "016600", NAME: "Census Tract 166", AREALAND: "1000000" }],
          Counties: [{ STATE: "06", COUNTY: "075", NAME: "San Francisco County" }],
          "Incorporated Places": [{ STATE: "06", PLACE: "67000", NAME: "San Francisco city" }],
        },
      },
    });
    expect(geo).toMatchObject({ state: "06", county: "075", tract: "016600", place: "67000", landAreaSqM: 1_000_000 });
  });

  it("returns null outside Census coverage", () => {
    expect(parseCensusGeographies({ result: { geographies: {} } })).toBeNull();
  });
});

describe("parseAcsRow", () => {
  it("keeps published estimates and drops Census sentinel codes", () => {
    const row = parseAcsRow([
      ["NAME", "B01003_001E", "B19013_001E"],
      ["Census Tract 166", "4200", "-666666666"],
    ]);
    expect(row).toEqual({ NAME: null, B01003_001E: 4200, B19013_001E: null });
  });
});
