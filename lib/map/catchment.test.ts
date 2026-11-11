import { describe, expect, it } from "vitest";

import { catchmentMeters } from "@/lib/map/catchment";

describe("catchment distance", () => {
  it("converts kilometers to meters", () => {
    expect(catchmentMeters(1.5, "km")).toBe(1_500);
    expect(catchmentMeters(500, "m")).toBe(500);
    expect(catchmentMeters(50, "km")).toBe(50_000);
  });

  it("rejects distances above 50 km", () => {
    expect(catchmentMeters(50.1, "km")).toBeNull();
    expect(catchmentMeters(50_001, "m")).toBeNull();
    expect(catchmentMeters(0, "km")).toBeNull();
    expect(catchmentMeters(-2, "m")).toBeNull();
  });
});
