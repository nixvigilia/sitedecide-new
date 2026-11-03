import "server-only";

import type { Coordinates, IsochroneProfile } from "@/lib/map/schema";
import { mapboxGet } from "@/lib/mapbox/search";

export type IsochroneGeometry =
  | { type: "Polygon"; coordinates: number[][][] }
  | { type: "MultiPolygon"; coordinates: number[][][][] };

export type IsochroneFeatureCollection = {
  type: "FeatureCollection";
  features: Array<{
    type: "Feature";
    properties: { contour?: number; metric?: string };
    geometry: IsochroneGeometry;
  }>;
};

/** Travel-time polygons around a point. Contours are minutes, largest first so shorter times draw on top. */
export async function fetchIsochrone(
  center: Coordinates,
  profile: IsochroneProfile,
  contoursMinutes: number[],
): Promise<IsochroneFeatureCollection> {
  const minutes = [...new Set(contoursMinutes)].sort((a, b) => a - b);
  const data = await mapboxGet<IsochroneFeatureCollection>(
    `/isochrone/v1/mapbox/${profile}/${center.longitude},${center.latitude}`,
    {
      contours_minutes: minutes.join(","),
      polygons: "true",
      denoise: "1",
    },
    15_000,
  );

  return {
    type: "FeatureCollection",
    features: [...(data.features ?? [])].sort(
      (a, b) => (b.properties?.contour ?? 0) - (a.properties?.contour ?? 0),
    ),
  };
}
