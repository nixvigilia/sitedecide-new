import { vi } from "vitest";

import { phBarangayPrismaFixture } from "@/lib/data/ph-barangay-fixture";

vi.mock("@/lib/prisma", () => ({
  prisma: {
    phBarangay: {
      findMany: vi.fn(() => Promise.resolve([...phBarangayPrismaFixture])),
    },
  },
}));
