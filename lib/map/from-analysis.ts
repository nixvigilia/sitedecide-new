import { mapViewSchema, type MapView } from "@/lib/map/schema";

type AnalysisLocation = {
  title: string;
  placeName: string | null;
  latitude: number;
  longitude: number;
  mapState?: unknown;
};

/** The saved map view, or a single-marker view when none was stored. */
export function mapViewFromAnalysis(analysis: AnalysisLocation): MapView {
  const saved = mapViewSchema.safeParse(analysis.mapState);
  if (saved.success) return saved.data;

  return {
    title: analysis.title,
    center: { latitude: analysis.latitude, longitude: analysis.longitude },
    zoom: 14,
    markers: [
      {
        latitude: analysis.latitude,
        longitude: analysis.longitude,
        label: analysis.placeName ?? analysis.title,
        kind: "site",
      },
    ],
  };
}

/** One view showing every saved analysis as a marker. */
export function mapViewFromAnalyses(analyses: AnalysisLocation[]): MapView | null {
  const [first] = analyses;
  if (!first) return null;
  return {
    title: "Saved analyses",
    center: { latitude: first.latitude, longitude: first.longitude },
    zoom: 12,
    markers: analyses.map((analysis) => ({
      latitude: analysis.latitude,
      longitude: analysis.longitude,
      label: analysis.title,
      kind: "saved",
    })),
  };
}
