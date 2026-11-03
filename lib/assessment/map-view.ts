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
    markers: [siteMarker, ...competitors, ...demand].slice(0, 50),
    isochrone: firstArea ? { profile: firstArea.profile, contoursMinutes: [firstArea.minutes] } : undefined,
  };
}

/** Counts within 1 km for the chart, taken from the same assessment the panel shows. */
export function assessmentChartSpec(assessment: SiteAssessment) {
  const groups = [assessment.direct, ...assessment.indirect, ...assessment.demand]
    .filter((group) => group.retrieved)
    .slice(0, 12);
  if (groups.length < 2) return null;
  return {
    title: "Listed places within 1 km",
    kind: "bar" as const,
    categories: groups.map((group) => group.label.slice(0, 40)),
    series: [
      {
        name: "Within 1 km",
        values: groups.map((group) => group.bands.find((band) => band.radiusMeters === 1_000)?.count ?? 0),
      },
    ],
  };
}
