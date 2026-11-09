import type { Coordinates } from "@/lib/map/schema";

export type AreaGeometry =
  | { type: "Polygon"; coordinates: number[][][] }
  | { type: "MultiPolygon"; coordinates: number[][][][] };

const EARTH_RADIUS_KM = 6_371.0088;
const toRad = (deg: number) => (deg * Math.PI) / 180;

function polygons(geometry: AreaGeometry): number[][][][] {
  return geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates;
}

/** Shoelace area of one [lng, lat] ring, projected equirectangularly around its mean latitude. */
function ringAreaKm2(ring: number[][]) {
  if (ring.length < 3) return 0;
  const meanLat = ring.reduce((sum, [, lat]) => sum + lat, 0) / ring.length;
  const cosLat = Math.cos(toRad(meanLat));
  let twiceArea = 0;
  for (let i = 0; i < ring.length; i++) {
    const [lng1, lat1] = ring[i];
    const [lng2, lat2] = ring[(i + 1) % ring.length];
    const x1 = toRad(lng1) * cosLat * EARTH_RADIUS_KM;
    const y1 = toRad(lat1) * EARTH_RADIUS_KM;
    const x2 = toRad(lng2) * cosLat * EARTH_RADIUS_KM;
    const y2 = toRad(lat2) * EARTH_RADIUS_KM;
    twiceArea += x1 * y2 - x2 * y1;
  }
  return Math.abs(twiceArea) / 2;
}

/** Area in km², outer rings minus holes. Accurate to a few percent at city scale. */
export function geometryAreaKm2(geometry: AreaGeometry) {
  return polygons(geometry).reduce((total, [outer, ...holes]) => {
    if (!outer) return total;
    return total + ringAreaKm2(outer) - holes.reduce((sum, hole) => sum + ringAreaKm2(hole), 0);
  }, 0);
}

function ringContains(ring: number[][], { latitude: y, longitude: x }: Coordinates) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

export function geometryContains(geometry: AreaGeometry, point: Coordinates) {
  return polygons(geometry).some(
    ([outer, ...holes]) =>
      outer !== undefined && ringContains(outer, point) && !holes.some((hole) => ringContains(hole, point)),
  );
}
