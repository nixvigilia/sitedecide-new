/** Prisma `phBarangay.findMany` rows for Vitest (Imus + one Manila point). */
export const phBarangayPrismaFixture = [
  {
    psgc: "042122001",
    name: "Anabu I-A",
    latitude: 14.3905,
    longitude: 120.9402,
    population2024: 6719,
    cityMunicipality: { name: "Imus City" },
    province: { name: "Cavite" },
  },
  {
    psgc: "042122002",
    name: "Anabu II-A",
    latitude: 14.386,
    longitude: 120.936,
    population2024: 3555,
    cityMunicipality: { name: "Imus City" },
    province: { name: "Cavite" },
  },
  {
    psgc: "138060001",
    name: "Barangay 1",
    latitude: 14.5995,
    longitude: 120.9842,
    population2024: 12_400,
    cityMunicipality: { name: "Manila" },
    province: { name: "Metro Manila" },
  },
] as const;
