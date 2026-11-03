import { describe, expect, it } from "vitest";

import { chartSpecSchema } from "@/lib/charts/schema";

const chart = {
  title: "Cafés nearby",
  kind: "bar" as const,
  categories: ["0–500 m", "500 m–1 km"],
  series: [{ name: "Cafés", values: [4, 9] }],
};

describe("chartSpecSchema", () => {
  it("accepts a series aligned with the categories", () => {
    expect(chartSpecSchema.parse(chart).title).toBe("Cafés nearby");
  });

  it("rejects a series whose length does not match the categories", () => {
    const result = chartSpecSchema.safeParse({
      ...chart,
      series: [{ name: "Cafés", values: [4] }],
    });
    expect(result.success).toBe(false);
  });
});
