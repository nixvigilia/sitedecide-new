import { isSameSite } from "@/lib/assessment/from-messages";
import { marketLookupFailed, type MarketOpportunityResearch } from "@/lib/ai/schemas/market-opportunity";
import { demographicsLookupFailed, type DemographicsResearch } from "@/lib/ai/schemas/research-finding";
import type { SiteDecideUIMessage } from "@/lib/ai/types";
import type { Coordinates } from "@/lib/map/schema";

const DEMOGRAPHICS_ASK =
  /\b(demograph\w*|populations?|households?|census|median age|incomes?|poverty|unemployment|employment|daytime population|who lives|age distribution|household size)\b/i;

export type DemographicsSource = "us-census" | "ph-bundled" | "web";

/** United States: Census API. Philippines: PSA / PSGC / labor tables in Postgres. Other countries: published web pages. */
export function demographicsSourceForCountry(countryCode: string | null | undefined): DemographicsSource {
  if (countryCode === "US") return "us-census";
  if (countryCode === "PH") return "ph-bundled";
  return "web";
}

/** True when this message is asking for people and demographics, so the lookup must run for the locked pin. */
export function messageAsksForDemographics(text: string) {
  return DEMOGRAPHICS_ASK.test(text);
}

const SHOW_BARANGAYS_ASK = /\b(brgys?|barangays?)\b/i;

/** True when the user wants nearby barangays drawn from stored coordinates, not geocoded by name. */
export function messageAsksToShowBarangays(text: string) {
  return SHOW_BARANGAYS_ASK.test(text) && /\b(show|map|plot|list|nearby|around|within|inside)\b/i.test(text);
}

/** Warns when the newest research in the chat belongs to a different pin than the locked target location. */
export function otherSiteDemographicsNote(
  previous: { label: string; latitude: number; longitude: number } | null,
  locked: { label: string; latitude: number; longitude: number },
) {
  if (!previous || isSameSite(previous, locked)) return null;
  return "The locked target location changed. Ignore every demographic figure already in this chat. Explain only the researchDemographics result from this turn, and do not name the earlier place.";
}

/**
 * Reuse a stored lookup only when it has confirmed figures for this pin.
 * An empty or failed lookup is run again, including when the user asks a second time.
 */
export function canReuseDemographicsResearch(
  research: { findings: readonly unknown[]; gaps: readonly string[]; site: Coordinates } | null,
  site: Coordinates,
  refresh: boolean,
) {
  if (refresh || !research) return false;
  if (!isSameSite(research.site, site)) return false;
  if (research.findings.length === 0 || demographicsLookupFailed(research)) return false;
  return true;
}

/** The newest demographics research in the conversation, optionally only for one site. */
export function latestDemographicsResearch(
  messages: SiteDecideUIMessage[],
  site?: Coordinates | null,
): DemographicsResearch | null {
  for (let m = messages.length - 1; m >= 0; m--) {
    const parts = messages[m].parts;
    for (let p = parts.length - 1; p >= 0; p--) {
      const part = parts[p];
      if (part.type !== "tool-researchDemographics" || part.state !== "output-available" || !part.output) continue;
      if (site && !isSameSite(part.output.site, site)) continue;
      return part.output;
    }
  }
  return null;
}

export function canReuseMarketResearch(
  research: { findings: readonly unknown[]; gaps: readonly string[]; site: Coordinates; outcome?: string } | null,
  site: Coordinates,
  refresh: boolean,
) {
  if (refresh || !research) return false;
  if (!isSameSite(research.site, site)) return false;
  if (marketLookupFailed(research)) return false;
  return research.findings.length > 0 || research.gaps.length > 0;
}

export function latestMarketResearch(
  messages: SiteDecideUIMessage[],
  site?: Coordinates | null,
): MarketOpportunityResearch | null {
  for (let m = messages.length - 1; m >= 0; m--) {
    const parts = messages[m].parts;
    for (let p = parts.length - 1; p >= 0; p--) {
      const part = parts[p];
      if (part.type !== "tool-researchMarketOpportunity" || part.state !== "output-available" || !part.output) continue;
      if (site && !isSameSite(part.output.site, site)) continue;
      return part.output;
    }
  }
  return null;
}
