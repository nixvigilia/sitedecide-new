import "server-only";

import { hasDeepSeekSearch } from "@/lib/ai/web-search";

const withSearch = `Published statistics:
- When the user asks for demographics, population, income, households, census figures, or local-government statistics, search the web before answering.
- Start with one query focused on the locked location or its city. Use at most one additional search if the first result does not provide a usable official figure.
- Prefer national statistics offices, census publications, and official city or local-government sources.
- Verify that the source actually supports the figure and identify the geographic area and reference year.
- Do not present a city-wide or barangay-wide figure as an exact count for a walking boundary.
- Do not tell the user that you searched, which product you used, or that a tool ran.
- Include the source and URL alongside the relevant figures.
- Explain what the figures mean for the user's business using the answer style above.`;

const withoutSearch = `Limits for this session:
- You cannot look up live published statistics.
- Do not invent census, income, household, or population figures.
- Answer the business question using information already available.
- If official figures are unavailable, explain what can still be learned from the available information.
- Invite the user to provide an official census table or city profile if they want a population-based analysis.
- Offer another useful analysis, such as nearby businesses, competitors, or walking and driving times.
- Do not mention providers, models, settings, products, or internal configuration.`;

export function demographicsResearcherInstructions() {
  return hasDeepSeekSearch() ? withSearch : withoutSearch;
}
