import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/prisma", () => ({
  prisma: {
    phBarangay: {
      findMany: vi.fn(),
    },
  },
}));

const { prisma } = await import("@/lib/prisma");
const { loadPhBarangayMapIndex } = await import("@/lib/data/ph-barangay-coordinates");

describe("loadPhBarangayMapIndex", () => {
  afterEach(() => {
    vi.mocked(prisma.phBarangay.findMany).mockReset();
  });

  it("loads from the database", async () => {
    vi.mocked(prisma.phBarangay.findMany).mockResolvedValue([
      {
        psgc: "012345678",
        name: "Sample",
        latitude: 14,
        longitude: 121,
        population2024: 100,
        cityMunicipality: { name: "City" },
        province: { name: "Province" },
      },
    ] as never);

    const index = await loadPhBarangayMapIndex();
    expect(index.rows).toHaveLength(1);
    expect(index.rows[0]).toMatchObject({ psgc: "012345678", population: 100 });
    expect(prisma.phBarangay.findMany).toHaveBeenCalled();
  });

  it("throws when the database has no coordinated barangays", async () => {
    vi.mocked(prisma.phBarangay.findMany).mockResolvedValue([]);

    await expect(loadPhBarangayMapIndex()).rejects.toThrow(/missing in the database/);
  });
});
