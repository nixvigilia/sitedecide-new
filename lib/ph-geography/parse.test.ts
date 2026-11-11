import { describe, expect, it } from "vitest";

import {
  parseCensusCount,
  parseCityClass,
  parseIncomeClassification,
  parseLegacyCode,
  parseRequiredCensusCount,
  parseUrbanRural,
  resolveProvincePsgc,
  submunicipalityPsgcForBarangay,
} from "@/lib/ph-geography/parse";

describe("PH PSGC parsing", () => {
  it("stores Unavailable 9-digit codes as null", () => {
    expect(parseLegacyCode("Unavailable")).toBeNull();
    expect(parseLegacyCode("012800000")).toBe("012800000");
  });

  it("treats a dash census count as missing", () => {
    expect(parseCensusCount("-", { allowMissing: true })).toBeNull();
    expect(parseRequiredCensusCount(2279)).toBe(2279);
    expect(() => parseRequiredCensusCount("-")).toThrow(/missing/);
  });

  it("drops empty income classifications and keeps PSA placeholders", () => {
    expect(parseIncomeClassification("")).toBeNull();
    expect(parseIncomeClassification("1st")).toBe("1st");
    expect(parseIncomeClassification("2nd*")).toBe("2nd*");
    expect(parseIncomeClassification("-")).toBe("-");
  });

  it("maps city class and urban/rural labels", () => {
    expect(parseCityClass("HUC")).toBe("huc");
    expect(parseUrbanRural("Rural")).toBe("rural");
  });

  it("only keeps province FKs that exist as provinces", () => {
    const provinces = new Set(["0102800000"]);
    expect(resolveProvincePsgc("0102800000", provinces)).toBe("0102800000");
    expect(resolveProvincePsgc("1380600000", provinces)).toBeNull();
    expect(resolveProvincePsgc(false, provinces)).toBeNull();
  });

  it("derives Manila district codes, including barangay numbers past 99", () => {
    const manila = ["1380601000", "1380602000", "1380610000", "1380614000"];
    expect(submunicipalityPsgcForBarangay("1380601001", manila)).toBe("1380601000");
    expect(submunicipalityPsgcForBarangay("1380601100", manila)).toBe("1380601000");
    expect(submunicipalityPsgcForBarangay("1380610001", manila)).toBe("1380610000");
    expect(submunicipalityPsgcForBarangay("1380614101", manila)).toBe("1380614000");
    expect(submunicipalityPsgcForBarangay("0102801001", manila)).toBeNull();
    expect(submunicipalityPsgcForBarangay("0102801001", [])).toBeNull();
  });
});
