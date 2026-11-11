import "@/lib/data/mock-ph-barangay-prisma";

import { beforeEach, describe, expect, it } from "vitest";

import { findBarangaysInCatchment, preloadPhBarangays, resetPhBarangayCacheForTests } from "@/lib/data/barangay";
import { formatMapContext } from "@/lib/map/context";
import type { MapView } from "@/lib/map/schema";

describe("map context", () => {
  beforeEach(() => {
    resetPhBarangayCacheForTests();
  });

  it("mentions the circle and the whole-barangay population together with travel time", async () => {
    await preloadPhBarangays();
    const match = await findBarangaysInCatchment({ latitude: 14.5995, longitude: 120.9842 }, 2_000);
    expect(match.count).toBeGreaterThan(0);
    const site = match.barangays[0];
    const view: MapView = {
      center: { latitude: site.latitude, longitude: site.longitude },
      zoom: 14,
      markers: [{ latitude: site.latitude, longitude: site.longitude, label: "Site", kind: "site" }],
      radiusMeters: 800,
      isochrone: { profile: "driving", contoursMinutes: [10] },
    };
    const text = await formatMapContext(view);
    expect(text).toContain("10 minute drive");
    expect(text).toContain("Catchment radius: 800 m");
    expect(text).toContain("whole barangay");
    expect(text).toContain("2024");
    expect(text).toContain(new Intl.NumberFormat("en").format(
      (await findBarangaysInCatchment(view.center, 800)).population,
    ));
  });
});
