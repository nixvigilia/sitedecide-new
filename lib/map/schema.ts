import { z } from "zod";

export const coordinatesSchema = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
});

export const mapMarkerSchema = coordinatesSchema.extend({
  label: z.string().max(120),
  kind: z
    .enum(["site", "competitor", "poi", "saved"])
    .default("poi")
    .describe(
      "site = the locked candidate only, competitor = the same kind of business as the user's, poi = anything else the user asked to see, saved = a saved analysis",
    ),
  group: z
    .string()
    .trim()
    .min(2)
    .max(40)
    .optional()
    .describe(
      "Legend name for this pin, in the user's words. Example: Offices when they asked for nearby offices. Required on every marker except the site.",
    ),
});

export const isochroneProfileSchema = z.enum(["driving", "walking", "cycling"]);

/** Travel-time contours from the Mapbox Isochrone API. At most four, each at most 60 minutes. */
export const isochroneSchema = z.object({
  profile: isochroneProfileSchema.default("driving"),
  contoursMinutes: z.array(z.number().int().min(1).max(60)).min(1).max(4).default([10]),
});

/** The payload every map view renders: chat tool results and saved analyses. */
export const mapViewSchema = z.object({
  title: z.string().max(120).optional(),
  center: coordinatesSchema,
  zoom: z.number().min(1).max(20).default(14),
  markers: z.array(mapMarkerSchema).max(50).default([]),
  radiusMeters: z
    .number()
    .positive()
    .max(50_000)
    .optional()
    .describe("Straight-line catchment. Prefer isochrone for travel-time reachability."),
  isochrone: isochroneSchema
    .optional()
    .describe(
      "Travel-time area around the center. Use for who can reach the site. Profiles are driving, walking, and cycling.",
    ),
  focus: coordinatesSchema
    .extend({ label: z.string().max(120).optional() })
    .optional()
    .describe("Camera target for one marker. Omit unless the user asks to look at a single place."),
});

export type Coordinates = z.infer<typeof coordinatesSchema>;
export type MapMarker = z.infer<typeof mapMarkerSchema>;

const KIND_LABEL: Record<MapMarker["kind"], string> = {
  site: "Candidate site",
  competitor: "Competitor",
  poi: "Point of interest",
  saved: "Saved analysis",
};

/** Legend row id. The site is always its own row. Other pins group by the requested name. */
export function markerGroupKey(marker: MapMarker) {
  if (marker.kind === "site") return "site";
  const group = marker.group?.trim();
  return group ? group.toLocaleLowerCase() : marker.kind;
}

export function markerGroupLabel(marker: MapMarker) {
  if (marker.kind === "site") return KIND_LABEL.site;
  return marker.group?.trim() || KIND_LABEL[marker.kind];
}

export function markerColor(marker: MapMarker, colors: Record<string, string>) {
  return colors[markerGroupKey(marker)] ?? colors[marker.kind] ?? "#2563eb";
}
export type IsochroneProfile = z.infer<typeof isochroneProfileSchema>;
export type Isochrone = z.infer<typeof isochroneSchema>;
export type MapView = z.infer<typeof mapViewSchema>;

/** Minute chips shown on the map. Mapbox allows at most four contours, each from 1 to 60. */
export const CONTOUR_MINUTE_CHOICES = [5, 10, 15, 30, 60] as const;
export const MAX_CONTOUR_COUNT = 4;

const PROFILE_LABEL: Record<IsochroneProfile, string> = {
  driving: "drive",
  walking: "walk",
  cycling: "bike ride",
};

export function isochroneProfileLabel(profile: IsochroneProfile) {
  return PROFILE_LABEL[profile];
}

/** Keep the user's site pin and camera center. Other markers and overlays may change. */
export function overlayOnLockedSite(locked: MapView, incoming: MapView): MapView {
  const site = locked.markers.find((marker) => marker.kind === "site");
  const extras = incoming.markers.filter((marker) => marker.kind !== "site");
  return {
    ...incoming,
    title: locked.title ?? site?.label,
    center: site ? { latitude: site.latitude, longitude: site.longitude } : locked.center,
    markers: site ? [site, ...extras] : extras,
  };
}

/** Street-level zoom when the user locks a candidate site from setup or search. */
export const CANDIDATE_SITE_ZOOM = 17;

/** Move or create the site pin. Other markers stay only when keepOtherMarkers is set. */
export function placeSite(
  view: MapView,
  point: Coordinates,
  label: string,
  keepOtherMarkers: boolean,
): MapView {
  const site: MapMarker = { ...point, label, kind: "site" };
  const next: MapView = {
    ...view,
    title: label,
    center: point,
    zoom: keepOtherMarkers ? view.zoom : CANDIDATE_SITE_ZOOM,
    markers: keepOtherMarkers
      ? [site, ...view.markers.filter((marker) => marker.kind !== "site")]
      : [site],
  };
  delete next.radiusMeters;
  delete next.isochrone;
  delete next.focus;
  return next;
}

/** Idle camera before a site is chosen. Metro Manila, where the sample prompts are set. */
export const STARTER_MAP_VIEW: MapView = {
  center: { latitude: 14.5995, longitude: 120.9842 },
  zoom: 11,
  markers: [],
};
