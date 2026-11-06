import type { MapMarker } from "@/lib/map/schema";
import type {
  ContextSource,
  Development,
  DevelopmentCategory,
  DevelopmentStatus,
  Hazard,
  SiteContext,
  SourceTier,
} from "@/lib/site-context/schema";

export const STATUS_LABEL: Record<DevelopmentStatus, string> = {
  proposed: "Proposed",
  announced: "Announced",
  approved: "Approved",
  under_construction: "Under construction",
  operational: "Operational",
  delayed_or_suspended: "Delayed or suspended",
  unknown: "Status unknown",
};

export const CATEGORY_LABEL: Record<DevelopmentCategory, string> = {
  commercial: "Commercial",
  residential: "Residential",
  transport: "Transport and infrastructure",
  institutional: "Institutional",
  industrial: "Industrial and employment",
};

export const TIER_LABEL: Record<SourceTier, string> = {
  official: "Official",
  developer: "Developer",
  news: "News, secondary",
  mapped: "Mapped by OpenStreetMap contributors",
};

export const EVIDENCE_LABEL: Record<Hazard["evidence"], string> = {
  historical: "Historical events",
  observed: "Observed",
  modeled: "Modeled hazard level",
  projected: "Projection",
};

const OUTLOOK_ORDER: Development["outlook"][] = ["upcoming", "needs_verification", "existing"];

export const OUTLOOK_LABEL: Record<Development["outlook"], string> = {
  upcoming: "Upcoming",
  needs_verification: "Needs verification",
  existing: "Already operating",
};

/** Upcoming first, then stale or unclear, then already operating. Nearest first within each. */
export function developmentGroups(context: SiteContext) {
  return OUTLOOK_ORDER.map((outlook) => ({
    outlook,
    label: OUTLOOK_LABEL[outlook],
    items: context.developments
      .filter((development) => development.outlook === outlook)
      .sort((a, b) => (a.distanceMeters ?? Infinity) - (b.distanceMeters ?? Infinity)),
  })).filter((group) => group.items.length > 0);
}

/** Modeled levels first, historical records after, so the two kinds of evidence stay apart. */
export function hazardGroups(context: SiteContext) {
  return [
    { label: "Hazard levels", items: context.hazards.filter((hazard) => hazard.evidence !== "historical") },
    { label: "Recorded events", items: context.hazards.filter((hazard) => hazard.evidence === "historical") },
  ].filter((group) => group.items.length > 0);
}

export function sourcesFor(context: SiteContext, ids: string[]): ContextSource[] {
  return ids
    .map((id) => context.sources.find((source) => source.id === id))
    .filter((source): source is ContextSource => !!source);
}

export type ContextMapLayer = {
  key: string;
  label: string;
  color: string;
  defaultVisible: boolean;
  markers: MapMarker[];
};

const CATEGORY_COLOR: Record<DevelopmentCategory, string> = {
  commercial: "#eab308",
  residential: "#16a34a",
  transport: "#0891b2",
  institutional: "#db2777",
  industrial: "#7c3aed",
};

const LAYER_LABEL: Record<DevelopmentCategory, string> = {
  commercial: "Commercial projects",
  residential: "Residential projects",
  transport: "Transport projects",
  institutional: "Institutional projects",
  industrial: "Industrial projects",
};

/**
 * Map layers for records that have real coordinates. Admin-level hazard
 * ratings have no geometry and are not drawn.
 */
export function siteContextLayers(context: SiteContext): ContextMapLayer[] {
  const layers: ContextMapLayer[] = (Object.keys(LAYER_LABEL) as DevelopmentCategory[]).map((category) => ({
    key: LAYER_LABEL[category].toLocaleLowerCase(),
    label: LAYER_LABEL[category],
    color: CATEGORY_COLOR[category],
    defaultVisible: true,
    markers: context.developments
      .filter((development) => development.category === category && development.outlook !== "existing")
      .filter((development) => development.latitude !== null && development.longitude !== null)
      .map((development) => ({
        latitude: development.latitude!,
        longitude: development.longitude!,
        label: `${development.name} · ${STATUS_LABEL[development.status]}`,
        kind: "poi" as const,
        group: LAYER_LABEL[category],
      })),
  }));

  const incidents = context.hazards.flatMap((hazard) => hazard.incidents);
  layers.push({
    key: "recorded earthquakes",
    label: "Recorded earthquakes",
    color: "#475569",
    defaultVisible: false,
    markers: incidents.map((incident) => ({
      latitude: incident.latitude,
      longitude: incident.longitude,
      label: `${incident.magnitude !== null ? `M${incident.magnitude.toFixed(1)} ` : ""}${incident.occurredAt.slice(0, 4)}`,
      kind: "poi" as const,
      group: "Recorded earthquakes",
    })),
  });

  return layers.filter((layer) => layer.markers.length > 0);
}
