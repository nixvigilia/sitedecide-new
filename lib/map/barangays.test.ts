import { describe, expect, it } from "vitest";

import { selectBarangaysInCatchment, type BarangayRecord } from "@/lib/map/barangays";

const rows: BarangayRecord[] = [
  {
    psgc: "1",
    name: "Inside",
    city: "Quezon City",
    province: "NCR",
    latitude: 14.6,
    longitude: 121.03,
    population: 1_000,
  },
  {
    psgc: "2",
    name: "Also inside",
    city: "Quezon City",
    province: "NCR",
    latitude: 14.601,
    longitude: 121.03,
    population: 500,
  },
  {
    psgc: "3",
    name: "Outside",
    city: "Quezon City",
    province: "NCR",
    latitude: 14.7,
    longitude: 121.2,
    population: 9_000,
  },
];

describe("barangays in a catchment", () => {
  it("keeps centers inside the radius and sums their published population", () => {
    const result = selectBarangaysInCatchment(rows, { latitude: 14.6, longitude: 121.03 }, 500, 2020);
    expect(result.barangays.map((row) => row.name)).toEqual(["Inside", "Also inside"]);
    expect(result.count).toBe(2);
    expect(result.population).toBe(1_500);
    expect(result.censusYear).toBe(2020);
  });
});
