import { config } from "dotenv";
import { describe, expect, it } from "vitest";

config({ path: [".env.local", ".env"], quiet: true });

describe.skipIf(
  process.env.INTEGRATION_TESTS !== "1" ||
    !process.env.DEEPSEEK_API_KEY ||
    !process.env.NEURALWATT_API_KEY,
)("researchDemographics (live APIs)", () => {
    it(
      "returns a verified population figure for an Imus barangay pin",
      async () => {
        const { researchDemographics } = await import("@/lib/ai/agents/demographics-researcher");
        const research = await researchDemographics({
          site: { label: "Anabu II-A, Imus City", latitude: 14.386, longitude: 120.936 },
          businessCategoryId: "hotel",
        });
        expect(research.findings.length).toBeGreaterThan(0);
        expect(research.findings.some((finding) => finding.category === "population")).toBe(true);
      },
      180_000,
    );
});
