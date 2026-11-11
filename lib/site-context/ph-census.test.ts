import "@/lib/data/mock-ph-barangay-prisma";

import { beforeEach, describe, expect, it } from "vitest";

import { preloadPhBarangays, resetPhBarangayCacheForTests, resolvePhBarangay } from "@/lib/data/barangay";
import { fetchPhBarangayDemographics } from "@/lib/site-context/ph-census";

describe("Philippine barangay demographics", () => {
  beforeEach(() => {
    resetPhBarangayCacheForTests();
  });

  it("resolves Anabu I-A in Imus by name", async () => {
    await preloadPhBarangays();
    const row = await resolvePhBarangay(
      { latitude: 14.39, longitude: 120.94 },
      {
        countryCode: "PH",
        country: "Philippines",
        names: ["Anabu I-A", "Imus", "Cavite"],
        label: "Imus, Cavite, Philippines",
      },
      "Anabu I-A, Imus City",
    );
    expect(row?.name).toBe("Anabu I-A");
    expect(row?.population).toBe(6719);
  });

  it("returns a measured barangay population finding", async () => {
    const result = await fetchPhBarangayDemographics(
      { latitude: 14.386, longitude: 120.936 },
      {
        countryCode: "PH",
        country: "Philippines",
        names: ["Anabu II-A", "Imus", "Cavite"],
        label: "Imus, Cavite, Philippines",
      },
      "Anabu II-A, Imus City",
    );
    expect(result?.findings.length).toBeGreaterThanOrEqual(1);
    expect(result?.findings[0]).toMatchObject({
      category: "population",
      value: 3555,
      geography: { name: "Anabu II-A", level: "barangay" },
      evidence: "measured",
      confidence: "high",
    });

    const lguClass = result?.findings.find((finding) => finding.category === "lgu_income_class");
    if (lguClass) {
      expect(lguClass.evidence).toBe("researched");
      expect(lguClass.geography.level).not.toBe("barangay");
    }
  });
});
