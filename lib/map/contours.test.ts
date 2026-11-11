import { describe, expect, it } from "vitest";

import { addContourMinute, parseContourMinute } from "@/lib/map/contours";
import { CONTOUR_MINUTE_CHOICES, isochroneSchema } from "@/lib/map/schema";

describe("travel time contours", () => {
  it("offers 5, 10, 15, 30, and 60 minutes", () => {
    expect([...CONTOUR_MINUTE_CHOICES]).toEqual([5, 10, 15, 30, 60]);
    expect(isochroneSchema.parse({}).contoursMinutes).toEqual([10]);
  });

  it("accepts a custom minute from 1 through 60", () => {
    expect(parseContourMinute("1")).toBe(1);
    expect(parseContourMinute("60")).toBe(60);
    expect(parseContourMinute("7")).toBe(7);
    expect(parseContourMinute("0")).toBeNull();
    expect(parseContourMinute("61")).toBeNull();
    expect(parseContourMinute("10.5")).toBeNull();
    expect(addContourMinute([5], 12)).toEqual([5, 12]);
    expect(addContourMinute([5, 12], 12)).toEqual([5, 12]);
  });

  it("rejects a fifth contour", () => {
    expect(addContourMinute([5, 10, 15, 30], 60)).toBeNull();
    const parsed = isochroneSchema.safeParse({
      profile: "driving",
      contoursMinutes: [5, 10, 15, 30, 60],
    });
    expect(parsed.success).toBe(false);
  });
});
