# Location Adviser improvement plan

This plan follows `docs/product/business-first-location-intelligence.md` and the code audit in `docs/architecture/location-adviser-audit.md`. It improves the current adviser, tools, and suitability rules. It does not replace them with a new agent stack.

Essential work is what the product cannot say honestly without. Later work is useful and should wait until the essential path is stable.

## Keep

- `lib/ai/agents/location-adviser.ts` as the only assistant that talks to the owner. Specialists stay evidence-only: `researchDemographics`, `researchMarketOpportunity`, `researchSiteContext`.
- Locked pin, `overlayOnLockedSite`, and the refusal to move the site from chat.
- `computeSiteAssessment` plus Mapbox category search and isochrones as the geographic evidence path (`lib/assessment/engine.ts`, `lib/poi/mapbox.ts`, `lib/mapbox/isochrone.ts`).
- Listing caps, `atLeast` bands, and the rule that a failed or empty search is not proof of absence.
- Page-checked figures in the demographics and market researchers (`figureAppearsIn`, quote checks, `CitationRejectedError` for developments).
- US Census path versus web lookup for other countries.
- In-conversation reuse: `canReuseDemographicsResearch`, `canReuseMarketResearch`, and reloading prior tool outputs in `app/api/chat/route.ts`.
- `assessmentForAdviser` stripping scores from the model payload.
- The report and chat card rendering `evaluateSuitability` instead of score bars (`components/assessment/assessment-view.tsx`).
- Internal scores in `lib/assessment/methodology.ts` until a later pass rewrites `deriveFindings` to use the same thresholds suitability already uses (`reachRatio`, counts). Do not delete score fields in the first change. Saved assessments and methodology tests depend on them.
- No overall investment score.
- Zoning behavior: do not research permits unless asked, and never say a use is legal.
- Hazard wording: area-wide screening, country fallback called out, earthquakes kept separate from modeled levels.
- Step limit and failure handling (`runToolSafely`, budget notification). Do not raise `isStepCount(12)` to buy more unfocused tool calls.

## Change in the Location Adviser

Edit `locationAdviserInstructions` and `buildLocationAdviserInstructions`. Do not add a second adviser.

1. Replace the opening sentence. The owner may run any location-relevant business, not only a café, restaurant, shop, clinic, or studio. Point at the business label and the operating model in the map context, and at any offer the owner describes in the conversation.
2. State the job as the Business Location Decision Brief. On a fit question, cover only the sections that have something real to say, in this order:
   - overall assessment (the suitability stance, in prose)
   - potential customers
   - local opportunities
   - online opportunities
   - competition
   - accessibility and operations
   - risks and limitations
   - missing evidence
   - before investing
3. Require the five-question reading for each important finding: what it says about the place, why it matters to this business, how it could affect customers or acquisition, whether it is an opportunity, a concern, or an unknown, and what to verify.
4. Tell the model that a Mapbox category is a search key, not proof of the market. If the owner’s words are more specific than the category, follow the words. Never treat a missing category result as “no competitors.”
5. Remove the competitor fallback list that defaults to cafe, restaurant, coffee, grocery, and similar. Competitors come from the template’s direct ids in `formatMapContext`. If the owner names a different rival type, one `findNearbyPlaces` call for that id is enough. Do not scan the generic food list for a dentist or a clothing shop.
6. Select tools. Do not require `researchDemographics` and `researchMarketOpportunity` on every fit question.
   - Always `assessSite` once for a fit, competitor, access, or nearby question, then `readSuitability` once the evidence it needs is in hand.
   - `researchDemographics` when the question is about people, or when the business actually uses residential or workforce context (walk-in food, clinic, gym, school, laundry) and no reusable result exists.
   - `researchMarketOpportunity` when the question is about demand, tourism, industry conditions, delivery demand, or shipping, and no reusable result exists. Hotels keep the visitor-statistics requirement that suitability already enforces.
   - `researchSiteContext` when the owner asks about change or hazards, or when they ask whether the site is worth considering and hazards have not been run. One call, then reuse. Do not also run `webSearch` unless a specific project is missing from that result.
   - Skip demographics for a pure competitor-map question. Skip market research for a pure travel-time question.
7. Keep the existing refresh and reuse rules. A demographics question may still call the tool every time so the locked pin is explicit. The tool keeps `canReuseDemographicsResearch`.
8. Online and acquisition. Read `Operating model` from the map context.
   - Walk-in: short walk, visibility, generators, nearby direct competitors.
   - Delivery: driving or riding area, not a tight walk as a rejection by itself.
   - Online: shipping, suppliers, and a workable base. Do not treat foot traffic as the demand test.
   - Hybrid: say which channel a finding supports.
   - Promotion `online` or `both` is a plan, not evidence of demand. Do not infer customers from social popularity.
   - If no online research was run, the online section says what was not established. It does not invent search interest.
9. Keep score bans, success bans, citation rules, and the hotel population warning.
10. Align the written brief with `readSuitability`. The model explains that result. It does not invent a second stance. Where suitability is silent on online or acquisition, the model may add a clearly labeled unknown. It may not upgrade the status.

`formatMapContext` should keep passing `operatingModelNote`. When a free-text offer exists later, add one line for it. Until then, the category label and the owner’s messages are the business description.

## Reuse these tools

| Need | Use |
| --- | --- |
| Nearby listings, distances, caps | `assessSite` and, for one extra category, `findNearbyPlaces` |
| Travel time | Isochrones already inside `assessSite`. `showOnMap` only when the owner needs a different mode or duration than the 10-minute walk and drive already retrieved |
| Published population and related indicators | `researchDemographics` |
| Published demand indicators | `researchMarketOpportunity` |
| Projects and hazards | `researchSiteContext`, then `addCitedDevelopment` with `webSearch` only for a named missing project |
| Stance and checks | `readSuitability` |
| Map and chart | `showOnMap`, `showChart` for figures already in the reply |
| Save | `saveAnalysis` |

Do not add a parallel “competitor agent” or “online agent” that writes its own recommendation.

## Essential research additions

These are extensions of existing functions, not new products.

### 1. Business and acquisition in research selection

Pass `purchase` and `promotion` into the adviser’s tool policy (prompt, as above). Pass `purchase` into `evaluateSuitability` so walk concerns follow the operating model:

- `walk_in`: a tight walking area can be a concern.
- `delivery`: judge the driving area. A tight walk is context, not a concern, unless the owner also depends on walk-in (`mixed`).
- `online`: do not treat walk or amenity targets as demand. Record shipping and supplier evidence as unknown when market research did not return it.
- `mixed`: explain both. Do not let a single tight walk set the stance.

`deriveFindings` already branches on `purchase`. Suitability should catch up so the brief and the stored findings do not disagree. Prefer one rule location. The first implementation can leave `deriveFindings` in place and stop sending those strings to the model, which is already true, and change only suitability plus the prompt.

### 2. Stop generic demand generators from posing as customers

`getAnalysisTemplate`’s generic branch always searches offices, apartments, and schools. That is wrong for hotels (the hotel template already avoids it), for online businesses, and for many services.

Essential change: when `purchase` is `online`, do not treat those categories as demand support in suitability. Optional in the same change: skip searching them in `computeSiteAssessment` for `online` so the fit path makes fewer Mapbox calls. Keep the searches for walk-in generic businesses until real templates exist. Document the office, home, and school set as a weak proxy, not as customers.

### 3. Market queries by acquisition, still page-checked

Extend `marketSearchQueries` without raising `MAX_SEARCHES` above 3:

- Hotel: keep visitor, tourism, and accommodation queries.
- Online: keep shipping and suppliers. Drop generic “industry demand” for that case.
- Delivery: keep a delivery-area query. Do not use the word “demand” in the query as if the search result were demand.
- Walk-in and mixed: one local-economy or industry query using the business label, plus one query only when the category is known to need a special indicator (hotel already does).

Stop using `selectDemographicPages` for market URLs, or give market research its own ranker that does not prefer census hosts. Census ranking is appropriate in `researchDemographics` only. This is the highest-leverage fix inside market research. Web open and HTML extraction are described in `docs/architecture/web-research-extraction.md`.

Do not add a model call that estimates market size when pages do not state a number.

### 4. Demographic focus only when it changes the lookup

Add profiles only for businesses where the default indicator list causes a known misread. First additions, still inside `demographicFocus`:

- Hotel, hostel, resort: do not prefer residential population as the lead. The note should say visitor statistics belong to market research, and residential figures are context only.
- Online purchase: prefer nothing about foot traffic. If a lookup runs, employment and logistics context are optional. Skip the tool entirely when the question does not ask about people.

Do not build a profile for all 502 categories. Unlisted businesses keep `DEFAULT_INDICATORS`, and the adviser must say those figures are area context.

### 5. Decision brief copy

Update `guidedPrompts` so the primary fit prompt asks whether the location is worth considering for this business and how customers would be reached. Keep the separate competitor, access, people, outlook, and hazard prompts so owners can ask for one slice without the full stack.

Update `AssessmentView` section titles only after suitability returns the same groups. Until then, the five current sections can stay. Add an online-opportunity block only when there is a market finding or an explicit unknown for `purchase === "online"` or promotion `online` or `both`. Do not show an empty optimistic section.

`decideStatus` should stay conservative:

- Missing demand stays `mixed_indicators` or `insufficient_evidence`, never a hidden negative.
- Do not start emitting `significant_concerns` until hazard results are actually an input and tests name the cases. The label can remain unused.
- Do not create an overall score.

## Research to add later

Not in the first implementation. Each one needs a source that can be checked. If the source is missing, the brief should keep the gap.

| Topic | Why it waits |
| --- | --- |
| Search-interest and local search demand | No checked source is wired. A search snippet is not demand. |
| Competitor websites and positioning | Needs a page fetch and an extraction schema. Do not let the adviser browse freely. |
| Delivery-platform menus | Often login-walled or incomplete. A missing listing is not “not on the platform.” |
| Marketplaces and community discussions | Easy to over-read. Separate visibility from transactions in the schema before showing it. |
| Competitors inside a delivery isochrone | Needs a point-in-polygon pass over listings. The 10-minute drive is only a proxy today. |
| Residential coverage inside the isochrone | No population dataset is joined to the polygon. Do not allocate a city population into the contour. |
| Free-text business type separate from Mapbox | Schema and setup change. Until then, the closest category plus the owner’s description is the workaround, and the prompt must say the category is incomplete. |
| More dedicated templates (dental, apparel, auto repair, school, salon) | Worth doing after the generic and online rules are honest. Copy the hotel pattern: direct, indirect, generators, and a market query set. |
| Local hazard providers | `LOCAL_PROVIDERS` stays empty until licensing allows it. |
| Property-level flood or geohazard | Do not imply ThinkHazard is the parcel. |

## How to spend fewer calls

- Fit question, walk-in café, nothing cached: `assessSite`, `researchDemographics`, `researchMarketOpportunity`, `readSuitability`. Same as today. This is the expensive justified path.
- Fit question, online purchase: `assessSite` (optionally without office, home, and school searches), `researchMarketOpportunity` with the shipping queries, `readSuitability`. Skip demographics unless asked.
- Fit question, hotel: keep market research. Demographics only if the owner asks who lives nearby, and the answer must not convert that into guests.
- Second turn, same pin: reuse assessment, market, and demographics. One `readSuitability` if the stance is not already in the thread. No new model extraction.
- Competitor-only prompt: `assessSite` only, plus `readSuitability` if the brief card is expected. Do not open pages.
- Do not call `findNearbyPlaces` for categories `assessSite` already returned.
- Do not call `showOnMap` for the default 10-minute walk and drive.
- Chat `webSearch` stays capped at two calls and stays tied to `addCitedDevelopment`.
- Leave specialist caps where they are (`MAX_SEARCHES` 3, open pages 3 or 4). Do not add a fourth researcher on the fit path.

Expected cost after the essential prompt change: online and delivery fit answers should drop one demographics extraction and up to three searches. Walk-in fit answers stay about the same. Adding site context to a full “worth considering” question adds Overpass, ThinkHazard, and USGS, and sometimes two development searches. Gate that on the fit wording so “who are the competitors” does not pay for hazards.

Mapbox volume is dominated by category count on the template. The generic template is about 1 direct + 3 demand + 2 transit searches, plus 2 isochrones. Dedicated templates are higher (café is 2 direct + 3 indirect + 4 demand + 2 transit). Caching already covers repeats for 30 minutes on a warm instance.

## Assessment scores

- Keep calculations in `methodology.ts` for this phase.
- Keep them out of `assessmentForAdviser`, the chat card, and the saved report.
- Do not add an overall score.
- When suitability and `deriveFindings` disagree, change suitability and the prompt first. A later cleanup can make `deriveFindings` call the same predicates as suitability so stored finding strings are not a second opinion.
- User-facing sentences stay in the form “several similar businesses are listed nearby; compare what they sell,” not “competition score: 70.”

## Tests and scenarios

Extend existing tests. Do not add a live-network suite.

| Case | Where |
| --- | --- |
| Online purchase does not treat a tight walk as a rejecting concern | `lib/assessment/suitability.test.ts` |
| Delivery purchase judges drive reach, not walk weight alone | same |
| Hotel without visitor findings stays `insufficient_evidence` | already the intended rule; keep it |
| Generic template plus online purchase does not cite offices as demand support | suitability test |
| `marketSearchQueries` for hotel, online, delivery, and default | `lib/ai/agents/market-opportunity-researcher.test.ts` |
| Market page ranking does not require a census host | new unit test beside the market ranker |
| Hotel demographic profile does not lead with “these residents are the guests” | `demographic-coverage` test |
| Adviser instructions contain the broad business scope and do not require both researchers for every fit question | a string or builder test if one exists; otherwise a small test on `buildLocationAdviserInstructions` |
| `assessmentForAdviser` still omits scores | `lib/assessment/report.test.ts` |
| Capped listings still cannot become “light competition” | existing report and suitability tests |
| Failed market lookup is not “no opportunity” | existing market and suitability tests |

Manual scenarios after implementation, with a locked pin:

- Walk-in café: brief talks about nearby cafés, walking reach, and published area population as context, not as customer count.
- Hotel: no residential population presented as demand. Missing tourism figures stay an unknown.
- Delivery food: a short walk is not the reason to reject the site. Driving area and listed food competitors are.
- Online clothing: foot traffic is not the demand test. Shipping is an unknown if no page stated it. No invented ecommerce demand.
- Dentist or hardware on the generic template: competitors use that category id, not cafés. The brief says indirect competitors and demand generators were not specialized.
- Empty Mapbox category: “none listed,” plus the coverage limitation, not “no competition.”
- Hazard question: area name on the rating, and a recommendation to check the local map.

## Implementation order

1. **Prompt and brief shape.** Update `locationAdviserInstructions` for scope, tool selection, acquisition, and the nine-part brief. Add a builder test for the critical lines. No schema change.
2. **Suitability respects purchase.** Thread `purchase` into `evaluateSuitability` and the report call sites. Fix walk-in versus delivery versus online. Tests in `suitability.test.ts`.
3. **Market search ranking.** Split market URL selection from `selectDemographicPages`. Keep the three-query cap and page verification.
4. **Demographic notes for hotel and online.** Small `demographicFocus` change. Skip running the tool for online fit questions in the prompt from step 1.
5. **Guided prompts.** Adjust `guidedPrompts` fit and demand text so generic businesses are not told that offices are customers. Keep hotel wording.
6. **Report sections.** Add online opportunity and acquisition wording in `AssessmentView` only where suitability or market context has a real item or an explicit gap.
7. **Templates worth specializing.** After the above is honest, add a few templates for categories owners actually pick (dental, apparel, auto repair, salon, school). Reuse the hotel pattern. Do not attempt all 502.
8. **Later research.** Competitor pages, delivery platforms, and search interest, each behind the same “page states it or it is a gap” rule.

## Out of scope for this plan

- Removing methodology scores.
- A new overall score.
- Replacing Mapbox.
- Letting the chat model search the web for statistics or competitor counts outside the specialists.
- Automatic zoning opinions.
- Joining population into isochrones.
- Rewriting `docs/features.md` in the same change as the prompt. Update that inventory when the behavior it describes has actually changed.
