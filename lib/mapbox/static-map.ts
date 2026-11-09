import type { MapView } from "@/lib/map/schema";

const MAX_PINS = 20;

const pin = (size: "s" | "l", color: string, longitude: number, latitude: number) =>
  `pin-${size}+${color}(${longitude.toFixed(5)},${latitude.toFixed(5)})`;

/**
 * Mapbox Static Images URL for printing a saved view. Only ever pass the public
 * browser token: the URL ends up in the page.
 */
export function staticMapUrl(view: MapView, publicToken: string) {
  const site = view.markers.find((marker) => marker.kind === "site");
  const others = view.markers.filter((marker) => marker.kind !== "site").slice(0, MAX_PINS);
  const overlays = [
    ...others.map((marker) =>
      pin("s", marker.kind === "competitor" ? "ba1a1a" : "4b90b8", marker.longitude, marker.latitude),
    ),
    ...(site ? [pin("l", "1e2b4d", site.longitude, site.latitude)] : []),
  ];
  const center = `${view.center.longitude.toFixed(5)},${view.center.latitude.toFixed(5)},${Math.min(view.zoom, 16)}`;
  const path = overlays.length > 0 ? `${overlays.join(",")}/${center}` : center;
  return `https://api.mapbox.com/styles/v1/mapbox/streets-v12/static/${path}/800x450@2x?access_token=${encodeURIComponent(publicToken)}`;
}
