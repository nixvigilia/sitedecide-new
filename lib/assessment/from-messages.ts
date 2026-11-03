import type { SiteAssessment } from "@/lib/assessment/schema";
import type { SiteDecideUIMessage } from "@/lib/ai/types";
import type { Coordinates } from "@/lib/map/schema";

const SAME_SITE_DEGREES = 1e-6;

export function isSameSite(a: Coordinates, b: Coordinates) {
  return (
    Math.abs(a.latitude - b.latitude) < SAME_SITE_DEGREES &&
    Math.abs(a.longitude - b.longitude) < SAME_SITE_DEGREES
  );
}

/** The newest completed assessment in the conversation, optionally only for one site. */
export function latestAssessment(
  messages: SiteDecideUIMessage[],
  site?: Coordinates | null,
): SiteAssessment | null {
  for (let m = messages.length - 1; m >= 0; m--) {
    const parts = messages[m].parts;
    for (let p = parts.length - 1; p >= 0; p--) {
      const part = parts[p];
      if (part.type !== "tool-assessSite" || part.state !== "output-available") continue;
      if (site && !isSameSite(part.output.site, site)) continue;
      return part.output;
    }
  }
  return null;
}
