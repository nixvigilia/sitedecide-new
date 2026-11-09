import type { AnalysisTemplate } from "@/lib/assessment/templates";
import { withArticle } from "@/lib/utils";
import type {
  ContextSource,
  Development,
  DevelopmentCategory,
  DevelopmentStatus,
  SourceTier,
} from "@/lib/site-context/schema";

/** Proposed or announced projects with no evidence newer than this are not presented as upcoming. */
export const STALE_AFTER_MONTHS = 24;
export const TRANSPORT_RADIUS_METERS = 15_000;
export const MAX_DEVELOPMENTS = 40;

const STALE_AFTER_MS = STALE_AFTER_MONTHS * 30.44 * 24 * 60 * 60 * 1000;

const RELEVANCE: Record<DevelopmentCategory, (template: AnalysisTemplate) => string> = {
  commercial: (t) => `Could add foot traffic, and could bring new ${t.plural} or similar businesses nearby.`,
  residential: (t) => `Could add households within reach of ${withArticle(t.label.toLowerCase())}, if it is built and occupied.`,
  transport: () => "Could change how customers reach the site once complete. Construction can disrupt access first.",
  institutional: (t) => `Could bring staff, students, patients, or visitors who might use ${withArticle(t.label.toLowerCase())}.`,
  industrial: () => "Could add daytime workers nearby, and possibly more truck traffic.",
};

const HOTEL_RELEVANCE: Record<DevelopmentCategory, string> = {
  commercial: "A commercial project may change nearby visitor activity. It does not by itself prove hotel demand.",
  residential: "New homes do not establish hotel demand.",
  transport: "A transport project may change how guests reach the site. Construction can disrupt access first.",
  institutional: "An institution may bring visitors. Confirm whether those visitors need overnight stays.",
  industrial: "Daytime workers are not hotel demand by themselves.",
};

export function businessRelevance(category: DevelopmentCategory, template: AnalysisTemplate) {
  if (template.id === "hotel") return HOTEL_RELEVANCE[category];
  return RELEVANCE[category](template);
}

/**
 * Where a project sits in the outlook. Old proposals without fresh evidence and
 * unclear statuses go to needs_verification, never to upcoming.
 */
export function classifyOutlook(
  status: DevelopmentStatus,
  evidenceDate: string | null,
  now: Date,
): { status: DevelopmentStatus; outlook: Development["outlook"] } {
  if (status === "operational") return { status, outlook: "existing" };
  if (status === "unknown" || status === "delayed_or_suspended") return { status, outlook: "needs_verification" };
  if (status === "proposed" || status === "announced") {
    const time = evidenceDate ? Date.parse(evidenceDate) : NaN;
    if (Number.isNaN(time) || now.getTime() - time > STALE_AFTER_MS) {
      return { status: "unknown", outlook: "needs_verification" };
    }
  }
  return { status, outlook: "upcoming" };
}

/** News alone cannot establish approval or construction. */
export function capStatusForTier(status: DevelopmentStatus, tier: SourceTier): DevelopmentStatus {
  if (tier === "news" && (status === "approved" || status === "under_construction")) return "announced";
  return status;
}

export function confidenceForTier(tier: SourceTier, hasCoordinates: boolean): Development["confidence"] {
  if ((tier === "official" || tier === "mapped") && hasCoordinates) return "high";
  if (tier === "official" || tier === "developer") return "medium";
  return "low";
}

const GOVERNMENT_HOST = /(^|\.)(gov|mil)(\.[a-z]{2})?$|(^|\.)(go|gob|gouv|govt|gc|gv)\.[a-z]{2}$|(^|\.)gov\.[a-z]{2}$|(^|\.)europa\.eu$/i;

export function isGovernmentHost(hostname: string) {
  return GOVERNMENT_HOST.test(hostname);
}

// --- OpenStreetMap ---------------------------------------------------------

export type OsmElement = {
  type: "node" | "way" | "relation";
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  timestamp?: string;
  tags?: Record<string, string>;
};

const TRANSPORT = /^(motorway|trunk|primary|secondary|tertiary|unclassified|road|residential_road|rail|light_rail|subway|monorail|tram|station|halt|platform|bridge|busway|bus_station|aerodrome|ferry_terminal)(_link)?$/;
const RESIDENTIAL = /^(residential|apartments|house|houses|detached|terrace|dormitory|condominium)$/;
const COMMERCIAL = /^(commercial|retail|office|mall|hotel|supermarket|marketplace|shop|mixed_use)$/;
const INSTITUTIONAL = /^(hospital|clinic|school|university|college|kindergarten|government|civic|public|townhall|library|courthouse|police|fire_station)$/;
const INDUSTRIAL = /^(industrial|warehouse|factory|logistics|depot|manufacture)$/;

export function categorizeOsm(tags: Record<string, string>): DevelopmentCategory | null {
  if (tags.highway === "construction" || tags.highway === "proposed") return "transport";
  if (tags.railway === "construction" || tags.railway === "proposed") return "transport";
  const values = [tags.construction, tags.proposed, tags.building, tags.landuse, tags.amenity].filter(
    (value): value is string => !!value && value !== "construction" && value !== "yes",
  );
  for (const value of values) {
    if (TRANSPORT.test(value)) return "transport";
    if (RESIDENTIAL.test(value)) return "residential";
    if (INSTITUTIONAL.test(value)) return "institutional";
    if (INDUSTRIAL.test(value)) return "industrial";
    if (COMMERCIAL.test(value)) return "commercial";
  }
  if (tags.shop) return "commercial";
  return null;
}

export function osmStatus(tags: Record<string, string>): DevelopmentStatus {
  if (tags.highway === "proposed" || tags.railway === "proposed" || tags.proposed) return "proposed";
  return "under_construction";
}

export function overpassQuery(center: { latitude: number; longitude: number }, radius: number, transportRadius: number) {
  const at = (r: number) => `(around:${Math.round(r)},${center.latitude},${center.longitude})`;
  return `[out:json][timeout:18];
(
  nwr${at(radius)}["construction"]["name"];
  nwr${at(radius)}["proposed"]["name"];
  nwr${at(radius)}["building"="construction"]["name"];
  nwr${at(radius)}["landuse"="construction"]["name"];
  nwr${at(transportRadius)}["highway"~"^(construction|proposed)$"]["name"];
  nwr${at(transportRadius)}["railway"~"^(construction|proposed)$"]["name"];
);
out center meta 150;`;
}

export const OSM_SOURCE_BASE: Omit<ContextSource, "id" | "url" | "title" | "publishedAt" | "retrievedAt"> = {
  provider: "OpenStreetMap contributors (Overpass API)",
  tier: "mapped",
  coverage: "Features mapped as under construction or proposed.",
  limitation:
    "Volunteer-mapped. Many projects are never mapped, and tags can lag reality. The date shown is the last edit to the feature, not an announcement. Data © OpenStreetMap contributors, ODbL.",
};
