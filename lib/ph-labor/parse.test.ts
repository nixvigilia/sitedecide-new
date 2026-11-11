import { describe, expect, it } from "vitest";

import { industryKeyForBusiness, PH_INDUSTRY_KEYS } from "@/lib/ph-labor/industry";
import { industryKeyFromLabel, normalizePhPlaceName, parseFiesSheet, psgcRegionName, selectFiesVariant } from "@/lib/ph-labor/parse";

describe("psgcRegionName", () => {
  it("maps names that lost an ñ in the PSGC seed", () => {
    expect(normalizePhPlaceName("City of Las Pi\uFFFDas")).toBe("las pinas");
    expect(normalizePhPlaceName("City of Las Piñas")).toBe("las pinas");
  });

  it("maps OWS and FIES region labels onto PSGC region names", () => {
    expect(psgcRegionName("..Region IV-A - CALABARZON")).toBe("Region IV-A");
    expect(psgcRegionName("..MIMAROPA Region")).toBe("MIMAROPA");
    expect(psgcRegionName("..National Capital Region")).toBe("National Capital Region");
    expect(psgcRegionName("REGION IVA - CALABARZON")).toBe("Region IV-A");
    expect(psgcRegionName("REGION I - ILOCOS REGION")).toBe("Region I");
    expect(psgcRegionName("NIR - NEGROS ISLAND REGION")).toBe("Negros Island Region");
    expect(psgcRegionName("CARAGA")).toBe("Region XIII");
    expect(psgcRegionName("BANGSAMORO AUTONOMOUS REGION IN MUSLIM MINDANAO")).toBe(
      "Bangsamoro Autonomous Region In Muslim Mindanao",
    );
  });
});

describe("industry keys", () => {
  it("slugs the OWS industry label and maps a café to food service", () => {
    expect(industryKeyFromLabel("..Accommodation and Food Service Activities")).toBe(PH_INDUSTRY_KEYS.food);
    expect(industryKeyForBusiness("cafe")).toBe(PH_INDUSTRY_KEYS.food);
    expect(industryKeyForBusiness("grocery")).toBe(PH_INDUSTRY_KEYS.retail);
    expect(industryKeyForBusiness("fitness_center")).toBeNull();
  });
});

describe("parseFiesSheet", () => {
  const sheet = [
    ["", "Region, Province, and HUC", "2021", "2023", "2025"],
    ["", "Philippines", "1", "2", "3", "1", "2", "3", "1", "2", "3"],
    ["", "REGION IVA - CALABARZON", "100", "110", "120", "200.5", "210.25", "220", "150", "160", "170"],
    ["", "CAVITE", "10", "11", "12", "180", "190.5", "200", "140", "150", "160"],
    ["", "City of Makati1/", "1", "2", "3", "500", "510.5", "520", "400", "410", "420"],
    ["", "REGION IX - ZAMBOANGA PENINSULA2/ (Including Province of Sulu)", "1", "1", "9", "1", "1", "90", "1", "1", "80"],
    ["", "REGION IX - ZAMBOANGA PENINSULA (Excluding Province of Sulu)", "8", "8", "1", "80", "80", "1", "70", "70", "1"],
  ];

  it("keeps province and city rows and converts thousands of pesos", () => {
    const rows = parseFiesSheet(sheet);
    const cavite = rows.find((row) => row.matchName === "cavite");
    expect(cavite).toMatchObject({ level: "province", regionLabel: "REGION IVA - CALABARZON" });
    expect(cavite?.years[2023]).toEqual({
      families: 11_000,
      averageIncomePhp: 190_500,
      averageExpenditurePhp: 150_000,
    });
    expect(rows.find((row) => row.level === "city")?.label).toBe("City of Makati");
    expect(rows.some((row) => row.label === "Philippines")).toBe(false);
  });

  it("picks the Sulu composition that matches the reference year", () => {
    const rows = parseFiesSheet(sheet).filter((row) => row.level === "region" && row.matchName === "Region IX");
    expect(selectFiesVariant(2023, rows)?.variant).toBe("excluding-sulu");
    expect(selectFiesVariant(2025, rows)?.variant).toBe("including-sulu");
    expect(selectFiesVariant(2023, rows)?.years[2023]?.averageIncomePhp).toBe(80_000);
  });
});
