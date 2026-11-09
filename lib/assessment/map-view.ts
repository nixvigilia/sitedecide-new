import type { SiteAssessment } from "@/lib/assessment/schema";
import type { MapMarker, MapView } from "@/lib/map/schema";

const MAX_DEMAND_MARKERS_PER_GROUP = 5;

/** Site, direct competitors, and demand generators, with the walk area when one was computed. */
export function assessmentMapView(assessment: SiteAssessment): MapView {
  const { site } = assessment;
  const competitors: MapMarker[] = assessment.direct.nearest.map((place) => ({
    latitude: place.latitude,
    longitude: place.longitude,
    label: place.name,
    kind: "competitor",
    group: assessment.direct.label.slice(0, 40),
  }));
  const indirect: MapMarker[] = assessment.indirect.flatMap((group) =>
    group.nearest.slice(0, MAX_DEMAND_MARKERS_PER_GROUP).map((place) => ({
      latitude: place.latitude,
      longitude: place.longitude,
      label: place.name,
      kind: "competitor" as const,
      group: group.label.slice(0, 40),
    })),
  );
  const demand: MapMarker[] = assessment.demand.flatMap((group) =>
    group.nearest.slice(0, MAX_DEMAND_MARKERS_PER_GROUP).map((place) => ({
      latitude: place.latitude,
      longitude: place.longitude,
      label: place.name,
      kind: "poi" as const,
      group: group.label.slice(0, 40),
    })),
  );
  const walk = assessment.travel.find((area) => area.profile === "walking");
  const firstArea = walk ?? assessment.travel[0];
  const siteMarker: MapMarker = {
    latitude: site.latitude,
    longitude: site.longitude,
    label: site.label.slice(0, 120),
    kind: "site",
  };

  return {
    title: site.label.slice(0, 120),
    center: { latitude: site.latitude, longitude: site.longitude },
    zoom: 15,
    markers: [siteMarker, ...competitors, ...indirect, ...demand].slice(0, 50),
    isochrone: firstArea ? { profile: firstArea.profile, contoursMinutes: [firstArea.minutes] } : undefined,
  };
}

const DISTANCE_BANDS = [
  { label: "0–500 m", radius: 500 },
  { label: "500 m–1 km", radius: 1_000 },
  { label: "1–3 km", radius: 3_000 },
] as const;

/** Observed direct-competitor listings in non-overlapping distance bands. Not a complete market total. */
export function assessmentChartSpec(assessment: SiteAssessment) {
  const group = assessment.direct;
  if (!group.retrieved) return null;
  const slices = DISTANCE_BANDS.flatMap((band, index) => {
    const innerRadius = index === 0 ? 0 : DISTANCE_BANDS[index - 1].radius;
    const beyondListing =
      group.completeWithinMeters !== null && innerRadius >= group.completeWithinMeters;
    if (beyondListing) return [];
    const outer = group.bands.find((item) => item.radiusMeters === band.radius);
    const inner = group.bands.find((item) => item.radiusMeters === innerRadius);
    return [{ label: band.label, count: Math.max(0, (outer?.count ?? 0) - (inner?.count ?? 0)) }];
  });
  if (slices.length < 2 || slices.every((slice) => slice.count === 0)) return null;
  const minimum = group.capped || group.bands.some((band) => band.atLeast);
  return {
    title: `${group.label} by distance`.slice(0, 80),
    kind: "bar" as const,
    categories: slices.map((slice) => slice.label),
    series: [{ name: minimum ? "At least this many" : "Listed", values: slices.map((slice) => slice.count) }],
    unit: minimum ? "minimum" : "listed",
  };
}
