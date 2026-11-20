import type { SiteDecideUIMessage } from "@/lib/ai/types";
import { assessmentMapView } from "@/lib/assessment/map-view";
import type { MapView } from "@/lib/map/schema";

/** The most recent map-worthy tool result in the conversation, if any. */
export function latestMapView(messages: SiteDecideUIMessage[]): MapView | null {
  for (let m = messages.length - 1; m >= 0; m--) {
    const parts = messages[m].parts;
    for (let p = parts.length - 1; p >= 0; p--) {
      const part = parts[p];
      if (!("state" in part) || part.state !== "output-available") continue;

      switch (part.type) {
        case "tool-showOnMap":
          return part.output;
        case "tool-showBarangays":
          return part.output.mapView;
        case "tool-assessSite":
          return assessmentMapView(part.output);
        case "tool-saveAnalysis":
          continue;
        case "tool-findNearbyPlaces": {
          const { center, category, places } = part.output;
          return {
            title: `${category} nearby`,
            center,
            zoom: 14,
            markers: [
              ...places.map((place) => ({
                latitude: place.latitude,
                longitude: place.longitude,
                label: place.name,
                kind: "poi" as const,
                group: categoryGroup(category),
              })),
            ],
          };
        }
        case "tool-findSavedAnalysesNearby": {
          const { center, radiusMeters, analyses } = part.output;
          return {
            title: "Saved analyses nearby",
            center,
            zoom: 13,
            radiusMeters,
            markers: analyses.map((analysis) => ({
              latitude: analysis.latitude,
              longitude: analysis.longitude,
              label: analysis.title,
              kind: "saved" as const,
            })),
          };
        }
        case "tool-geocodePlace":
        case "tool-showChart":
        case "tool-webSearch":
          continue;
      }
    }
  }
  return null;
}

function categoryGroup(category: string) {
  return category
    .split(/[_-]+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}
