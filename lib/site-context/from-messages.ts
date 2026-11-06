import { isSameSite } from "@/lib/assessment/from-messages";
import type { SiteDecideUIMessage } from "@/lib/ai/types";
import type { Coordinates } from "@/lib/map/schema";
import type { SiteContext } from "@/lib/site-context/schema";

/** The newest outlook and hazard snapshot in the conversation, including cited additions. */
export function latestSiteContext(
  messages: SiteDecideUIMessage[],
  site?: Coordinates | null,
): SiteContext | null {
  for (let m = messages.length - 1; m >= 0; m--) {
    const parts = messages[m].parts;
    for (let p = parts.length - 1; p >= 0; p--) {
      const part = parts[p];
      if (part.type !== "tool-researchSiteContext" && part.type !== "tool-addCitedDevelopment") continue;
      if (part.state !== "output-available") continue;
      const context = part.type === "tool-researchSiteContext" ? part.output : part.output.context;
      if (!context) continue;
      if (site && !isSameSite(context.site, site)) continue;
      return context;
    }
  }
  return null;
}
