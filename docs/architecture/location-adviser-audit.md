# Location Adviser architecture audit

Audit date: 2026-11-06. This document describes what the code does. It does not change it. Product intent is in `docs/product/business-first-location-intelligence.md`. Recommended changes are in `docs/architecture/location-adviser-improvement-plan.md`.

## Verdict

The shipped adviser already aims at a plain-language location brief and already hides scores from the model and the report UI. It does not yet match the product direction.

The opening instruction still limits the audience to a café, restaurant, shop, clinic, studio, or similar business. Business setup is a Mapbox category. Dedicated interpretation exists for only a few templates, and the hotel is the only type with its own demand rules. Customer acquisition is collected, but it mostly adjusts wording. It does not choose research. Online opportunity is not a research workflow. A general fit question always requests location evidence, demographics, and market research together.

## How a turn runs

`buildLocationAdviserInstructions` in `lib/ai/agents/location-adviser.ts` builds the system prompt from:

- the static `locationAdviserInstructions` string
- `noResearchInstructions` when `hasDeepSeekSearch()` is false (`lib/ai/web-search.ts` checks `DEEPSEEK_API_KEY`)
- `confidentialityInstructions`
- `formatMapContext` (`lib/map/context.ts`) for the locked map, business label, direct competitor category ids, and `operatingModelNote`
- `otherSiteDemographicsNote` when an earlier demographics result belongs to a different pin

`app/api/chat/route.ts` calls `streamText` with `createSiteDecideTools`, `stopWhen: isStepCount(12)`, and `prepareStep`. On step 0, if `messageAsksForDemographics` matches the user text, the route forces `researchDemographics`. No other tool is forced.

The locked site comes from the chat map. The adviser is told not to move the pin and not to call `geocodePlace` to replace it.

## Instruction behavior

The prompt in `locationAdviserInstructions` currently requires:

| Situation | Required tools |
| --- | --- |
| Fit, competitors, access, nearby places, or what is missing | `assessSite` once, unless the same site was already assessed and the user did not ask to refresh or change travel modes |
| Whether the site fits | Also `researchDemographics`, `researchMarketOpportunity`, then `readSuitability` once each, reused unless refresh is requested |
| Upcoming projects or hazards | `researchSiteContext` only when asked. Explicitly not part of a general fit question |
| Population and related demographics | `researchDemographics` on that turn even if figures were already listed, with `refresh` false unless the user asks to look the same pin up again |
| Saving | `saveAnalysis` only on request. If no assessment exists, `assessSite` first |

Other instruction constraints that match the product direction:

- Do not state a score, a rating out of 100, Good / Fair / Poor, or a success or failure prediction.
- Do not chart internal measurements with `showChart`.
- Do not search the web to count businesses.
- Do not treat national search interest or platform popularity as paying customers.
- Do not treat a failed lookup as absent demand or an absent hazard.
- Hotel-specific warning: offices, apartments, schools, residential population, and nearby-business counts are not hotel demand. Hostels, motels, and resorts are indirect.
- Capped listings are minimums (“at least”).
- Demographic figures stay at their published geography and are not catchment customers.
- Zoning is not researched unless asked, and legal permission is never asserted.
- Web search in the chat tool is for project pages used with `addCitedDevelopment`, not for demographic statistics.

Answer shape the prompt asks for on a fit question:

1. The opportunity
2. The customers and market
3. The surrounding area
4. The risks
5. What to do before investing, taken from `readSuitability`

That is narrower than the nine-part Business Location Decision Brief in the product document. Online opportunity, competition, and accessibility are folded into “surrounding area” or left to prose. The prompt also says not to force that structure onto every answer.

### Instruction conflicts with the product

- The first sentence limits businesses to café, restaurant, shop, clinic, studio, or similar. The picker and templates already accept a much wider Mapbox list. The prompt still teaches a narrow product.
- Competitor search is “use the Mapbox category id from the current map, otherwise pick cafe, restaurant, coffee, grocery, gym, pharmacy, school, bank, parking.” That fallback list pulls non-food businesses toward food and a few high-street categories.
- A fit question always runs demographics and market research. The product asks to select research from business type, place, and acquisition strategy, and to avoid unnecessary model calls.
- `researchSiteContext` is withheld from the fit question, while the brief’s risk section depends on it. The report then says hazard screening was not run. That is honest, and it leaves environmental risk out of the default decision.
- Accessibility guidance mentions walk-in, delivery, and online using the operating model, which is the right idea. It is prompt-only. `evaluateSuitability` does not read the purchase channel when it decides whether a tight walk is a concern (see below).
- The prompt tells the model to interpret competition itself and also to adopt `readSuitability`’s stance without inventing another one. Those can diverge: methodology findings still talk about “competition is dense” from an internal score, while suitability has its own competition wording.

## Tools

Defined in `createSiteDecideTools` (`lib/ai/tools.ts`).

| Tool | Responsibility |
| --- | --- |
| `assessSite` | `computeSiteAssessment` for the locked pin, business category, purchase channel, and requested travel profiles (default walking and driving, 10 minutes). Model output is `assessmentForAdviser`, which drops travel scores. |
| `researchSiteContext` | `researchSiteContext` in `lib/site-context/research.ts`. Developments and hazards. Not a rating. |
| `researchDemographics` | Reuses via `canReuseDemographicsResearch`, otherwise `researchDemographics`. |
| `researchMarketOpportunity` | Reuses via `canReuseMarketResearch`, otherwise `researchMarketOpportunity`. |
| `readSuitability` | `evaluateSuitability` from the current assessment plus same-site demographics, market, and site context. Throws if `assessSite` has not run. |
| `addCitedDevelopment` | Adds one project after a page check. Requires site context first. `CitationRejectedError` is returned as `rejected`. |
| `geocodePlace` | Named-place lookup. Must not replace the pin. |
| `findNearbyPlaces` | One Mapbox category near a point, limit 1–25, default 15. Returns `capped` and `countLabel`. |
| `showChart` | Echoes a chart spec. One chart per reply. |
| `showOnMap` | `overlayOnLockedSite` so the pin and center stay locked. |
| `findSavedAnalysesNearby` | `findAnalysesNearPoint`. |
| `saveAnalysis` | `createAnalysis` with assessment, site context, demographics, and market context when they match the coordinates. |
| `webSearch` | `searchWeb` with `source: "chat"`. Description limits it to a project page for `addCitedDevelopment`, at most two calls, not demographics. |

Chat UI labels live in `components/chat/tool-part.tsx`.

## Specialist research

Specialists do not talk to the owner. That split matches the product.

### Demographics — `lib/ai/agents/demographics-researcher.ts`

- United States: Census Bureau API via `fetchUsCensusDemographics` when `US_CENSUS_API_KEY` is set (`lib/site-context/us-census.ts`). Tract, or county when no tract is returned.
- Every other country: up to 3 web searches, up to 4 opened pages, then one `generateText` extraction. Figures are kept only when `figureAppearsIn` matches the page (or a quote matches for a non-numeric finding).
- `demographicFocus` (`lib/ai/agents/demographic-coverage.ts`) prefers indicators for four profiles only: coffee (`cafe`, `coffee`, `coffee_shop`, `coffee_roaster`, `turkish_coffeehouse`), childcare (`childcare`, `kindergarten`), clinic (`medical_clinic`, `hospital`, `dentist`, `doctors_office`, `pharmacy`), and fitness (`fitness_center`). Every other business gets `DEFAULT_INDICATORS`: population, households, household size, density, age, gender, income, poverty, employment, growth, daytime population, urbanization.
- Purchase channel is mentioned in the extraction prompt as context. It does not change which indicators are preferred.
- Queries prefer a national statistics host from `lib/ai/demographic-publishers.ts` when one is registered for the country. Web search cannot be assumed to find reliable local statistics everywhere. The researcher records gaps (`no_published`, `too_broad`, `outdated`, `conflicting`, `low_confidence`, `unreadable_source`) and a failed outcome via `DEMOGRAPHICS_LOOKUP_FAILED`.
- Reuse (`canReuseDemographicsResearch`): same pin, at least one finding, lookup not failed. Empty or failed results are run again. The adviser prompt separately says a demographics question must call the tool even when earlier messages listed figures. The tool may then return the stored object without a new lookup.

### Market opportunity — `lib/ai/agents/market-opportunity-researcher.ts`

- Not a score. Version `2026.11-1` in `lib/ai/schemas/market-opportunity.ts`.
- Up to 3 searches and 3 opened pages, then `generateText` with `Output.object`. Values must appear on the page. Snippets are not proof.
- Categories: `visitor_arrivals`, `tourism`, `accommodation_supply`, `industry_trend`, `local_economy`, `commercial_development`, `consumer_demand`, `threat`.
- Queries (`marketSearchQueries`):
  - `hotel`: visitor arrivals, accommodation, tourism statistics.
  - `purchase === "online"`: shipping, logistics, ecommerce, and wholesale suppliers.
  - `purchase === "delivery"`: “delivery demand” plus “local economy residential”.
  - otherwise: “industry demand” and “local economy commercial activity”.
- Page choice reuses `selectDemographicPages`, which ranks census and statistics hosts. Industry, marketplace, and tourism pages can lose to demographic compilers. That is a structural mismatch, not a separate online researcher.
- There is no workflow for search interest, local search demand, competitor websites, delivery-platform menus, marketplaces, or community discussions.
- `webSearch` on the adviser is explicitly not this workflow. Market research calls `searchWeb` itself with `source: "market"`.
- A failed or empty check is worded as not a finding that demand is absent (`MARKET_LOOKUP_FAILED` and the verify-step gap strings).

### Site context — `lib/site-context/research.ts`

- Outlook radius comes from the template (`outlookRadiusMeters`, 2–5 km). Transport projects use `TRANSPORT_RADIUS_METERS` (15 km, referenced from the feature inventory and `lib/site-context/developments.ts`).
- OpenStreetMap via Overpass for construction and proposed features. Public endpoints can time out. `OVERPASS_API_URL` overrides them. Cache TTL is 6 hours.
- `searchCitedDevelopments` (`lib/site-context/cited-search.ts`) runs up to 2 web searches and 2 page fetches for infrastructure or commercial construction, only when DeepSeek search is configured. It is not a general market search.
- `addCitedDevelopment` keeps a project only when the fetched page names it. News cannot set approved or under construction. Coordinates require a specific address or landmark inside the radius.
- Hazards: `hazardProvidersFor` in `lib/site-context/hazards.ts`. `LOCAL_PROVIDERS` is empty. Global providers are ThinkHazard (river, urban, and coastal flood, earthquake, landslide, cyclone, tsunami, volcano, water scarcity, extreme heat, wildfire) and USGS M5+ events within 100 km since 1976. ThinkHazard matches an admin division and can fall back to the country, which overstates site hazard and is flagged in product copy. No property-level provider is registered.

## Geographic and nearby-business research

`computeSiteAssessment` (`lib/assessment/engine.ts`) loads `getAnalysisTemplate`, then searches direct, indirect, demand-generator, and transit categories through `getPoiProvider()` (`lib/poi/provider.ts`, Mapbox adapter `lib/poi/mapbox.ts`). Isochrones come from `fetchIsochrone` for each requested profile at `TRAVEL_MINUTES` (10). Mapbox calls are limited to 4 at a time. Category and isochrone results are cached in memory for 30 minutes (`lib/poi/cache.ts`).

`lib/poi/mapbox.ts` caps each category request at 25 results, nearest first. `capped` is true when the returned length meets the limit. The methodology records the radius of complete coverage and marks wider bands `atLeast`.

Roles:

- **Direct** — template `direct` categories.
- **Indirect** — template `indirect` categories. The generic template sets this to an empty list, so most businesses have no indirect group.
- **Demand generators** — template `demand`. These are complementary or visit-generating places, not competitors. The generic template always uses offices (target 10), apartments and condos (target 8), and schools (target 1).
- **Transit** — `bus_stop` and `public_transportation_station`.

`findNearbyPlaces` can repeat a category `assessSite` already searched. The adviser is told to use both.

Travel modes are walking, driving, and cycling (`isochroneProfileSchema`). There is no riding or motorcycle profile. Delivery reach is approximated with driving. There is no service-area polygon beyond the isochrone the user or the assessment requested. Default assessment contours are 10 minutes, not a set of delivery bands.

## Mapbox categories

`lib/map/mapbox-category-ids.ts` is generated by `scripts/generate-mapbox-categories.mjs` from Mapbox’s category list. `MAPBOX_CATEGORY_IDS` contains 502 ids (the array from `shopping` through `whiskey_bar`). `BUSINESS_CATEGORIES` in `lib/map/categories.ts` is that full list, with label overrides and legacy aliases (`convenience` → `convenience_store`, `gym` → `fitness_center`, and others).

The site-setup combobox searches this list (`searchBusinessCategories`). A business that does not match an id cannot be stored as `businessCategoryId`. Examples that do exist as ids include `cafe`, `restaurant`, `convenience_store`, `clothing_store`, `hardware_store`, `dentist`, `medical_clinic`, `pharmacy`, `hotel`, `hostel`, `resort`, `salon`, `fitness_center`, `car_wash`, `auto_repair`, `car_dealership`, `school`, and `shipping_store`. Examples that do not exist as their own ids include karinderia, lechon manok, tutorial center, and a generic “online clothing business.” Those owners must pick a nearby Mapbox label or they cannot lock a category.

Mapbox’s own limitation string, stored on the provider source, says coverage varies by country and city and that new or informal businesses may be missing. The id list is a global catalog. It does not mean every id returns places in every country. Empty results remain “not listed,” not “none exist.”

### Templates — `lib/assessment/templates.ts`

Dedicated templates:

| Template id | Picker ids that resolve to it | Direct | Indirect | Demand generators | Walk weight |
| --- | --- | --- | --- | --- | --- |
| `cafe` | `cafe`, and aliases `coffee`, `coffee_shop` | cafe, coffee_shop | bakery, fast_food, convenience_store | offices, coworking, university, apartments | 0.7 |
| `restaurant` | `restaurant` | restaurant | fast_food, food_court, cafe | offices, apartments, malls, hotels | 0.5 |
| `hotel` | `hotel` | hotel | hostel, motel, resort | tourist attractions, museums, bus stops | 0.5 |
| `pharmacy` | `pharmacy` | pharmacy | convenience_store, supermarket, medical_supply_store | clinics, hospitals, doctors, apartments | 0.5 |
| `gym` | `gym` via alias to template; direct search id is `fitness_center` | fitness_center | yoga_studio, sports_club, swimming_pool | offices, apartments, university | 0.4 |
| `convenience` | `convenience`, `convenience_store` | convenience_store | supermarket, grocery, pharmacy | apartments, bus stops, offices, schools | 0.8 |
| `laundry` | `laundry` | laundry, dry_cleaners | none | apartments, dormitory, hotel, university | 0.7 |

`getAnalysisTemplate` falls through to a generic template for every other resolved category: one direct id (with `SEARCH_ID_FIXES` for a few legacy picker ids), no indirect categories, and the office / apartment / school demand set. Saturation reference is 30 direct competitors per km². The comment in the template file calls saturation and amenity targets Phase 1 heuristics, not published benchmarks.

`docs/features.md` omits the hotel template from its “dedicated templates” sentence. The code has it. Trust `TEMPLATES` in `lib/assessment/templates.ts`.

`guidedPrompts` and `sampleQuestions` in the same file phrase questions with the template label. Hotel demand prompts already warn that offices, homes, schools, and business counts are not hotel demand. Other businesses get the generic “places that might bring people past” prompt, including online and delivery businesses.

## Assessment engine and scores

`lib/assessment/methodology.ts` documents and computes:

- competition: `100 × (1 − min(1, density / saturationPerKm2))`, or null when the listing cap makes density unusable
- accessibility: travel-area reach versus an unobstructed circle, weighted by `travelWeights`, mixed with transit
- amenities: weighted share of demand generators that meet their 1 km target
- people and market dimensions: always insufficient placeholders (`peopleDimension`, `marketDimension`). They do not read `researchDemographics` or `researchMarketOpportunity`. The market comment still says population or spending data is not connected. That is stale relative to the researchers, which are connected beside the score, not inside it.

There is no overall score in `buildAssessment`.

`deriveFindings` still branches on those scores (competition ≤ 30 or ≥ 70, walk or drive score &lt; 40 or ≥ 80, amenities ≥ 70) and on `purchase`:

- `online` adds a gap that walking area is not the demand test and that shipping and operating cost were not measured
- `delivery` and `mixed` comment on the 10-minute drive
- `walk_in`, `mixed`, and a missing purchase value (`undefined`, older saves) comment on the walk and on transit
- `purchase === null` adds a gap that walking reach is not a reason to accept or reject the site

Those findings are stored on `SiteAssessment`. `assessmentForAdviser` returns direct, indirect, demand, transit, travel without `score`, sources, and `listingNote`. It does not pass dimension scores or `findings`. The model is not supposed to recite scores. Stored findings can still appear in older UI helpers such as `executiveSummary` and `visibleFindings` (`lib/assessment/report.ts`).

`components/assessment/assessment-view.tsx` renders `evaluateSuitability` (status label and reasons), competitor counts, travel areas, nearby places, demographics, and site context. A search of `components/` found no rendering of dimension `.score`. Scores are internal and persisted on `analyses.assessment`, not shown as score bars.

### Suitability — `lib/assessment/suitability.ts`

`evaluateSuitability` is deterministic. It does not call a model. Rule version `2026.11-2`.

- Hotel template uses `hotelEvidence`. Demand that can support a positive status is only `visitor_arrivals`, `tourism`, and `accommodation_supply`. Without that, status is `insufficient_evidence` even if access looks open.
- Every other template uses `localEvidence`. Demand that can support status is `consumer_demand`, `local_economy`, `industry_trend`, and `commercial_development`. `threat` findings become concerns. Nearby activity and access are context (`supportsStatus: false` on open reach).
- A tight walk is a concern only when the template’s walking weight is at least 0.6 (`cafe`, `convenience`, `laundry`). Purchase channel is not an argument to `evaluateSuitability`. A delivery or online business on the café template can still be marked for a tight walk. An online clothing shop on the generic template (walk weight 0.5) will not get that concern, but it still gets office, apartment, and school “activity” as a local positive.
- Competition wording does not treat a high listing count as automatically bad. Zero uncapped listings are a concern because the market may be untested or the listing may be incomplete. Capped listings stay insufficient rather than “light competition.”
- Recommendations are four generic local checks (visit, compare competitors, rent, ask people) or four hotel checks (visitor statistics, room positioning, access, flood map). They do not vary by delivery or online.
- `decideStatus` never returns `significant_concerns`, even though `STATUS_LABEL` defines “Serious risks to check first.” `docs/features.md` lists that label as something the brief can show. Current rules do not emit it. `suitability.test.ts` asserts a flood-style case is not `significant_concerns`.

The chat card and saved report both call `evaluateSuitability`. The adviser is told to adopt that stance after `readSuitability`. The stance can be produced without demographics and without site context. Market research changes it only when a qualifying finding exists.

## Persistence

Prisma (`prisma/schema.prisma`):

- Chat: `businessCategoryId`, `operatingModel` JSON, `mapState`.
- Analysis: `assessment`, `siteContext` (`site_context`), `researchContext` (`research_context`), `marketContext` (`market_context`).

`OperatingModel` (`lib/assessment/operating-model.ts`) is `purchase` (`walk_in`, `delivery`, `online`, `mixed`) and `promotion` (`local`, `online`, `both`, `undecided`). Setup in `components/chat/site-setup.tsx` collects both before a new chat proceeds (`components/chat/chat.tsx`).

`promotion` is included in `operatingModelNote` and therefore in the adviser prompt. It is not passed into `computeSiteAssessment`, `researchDemographics`, `researchMarketOpportunity`, or `evaluateSuitability`. Only `purchase` is passed into assessment and the two researchers.

## Online research, as it exists

| Need | In the codebase |
| --- | --- |
| Search interest or local search demand | Not implemented |
| Competitor websites and positioning | Not implemented. Listings have names and distances only |
| Delivery-platform presence | Not implemented. Delivery purchase only changes two search queries |
| Marketplaces | Not implemented |
| Communities and discussions | Not implemented |
| Demand beyond the neighborhood | Only if a checked page states an indicator in market or demographic research |
| Shipping and logistics | Two queries when `purchase` is `online`, extracted as generic market findings if a page states them |

`docs/features.md` is right that the chat `webSearch` tool is for cited developments. It is incomplete if read as “the product cannot search the web”: demographics, market, and cited-development search already call `searchWeb`.

## Research reuse and cost

Reuse across turns is message history, not a separate cache table:

- `latestAssessment`, `latestSiteContext`, `latestDemographicsResearch`, `latestMarketResearch` reload prior tool outputs for the locked pin (`lib/assessment/from-messages.ts`, `lib/ai/research-from-messages.ts`).
- Demographics reuse requires confirmed findings. Market reuse accepts a completed result that has findings or gaps, and skips only when `marketLookupFailed` is false. A completed market result with zero findings and a “not a finding that opportunity is absent” gap is reused.
- Mapbox and Overpass use in-memory caches on the warm server. They do not survive a cold start.

A fit answer, if the model follows the prompt, costs:

- one assessment: several category searches (direct + each indirect + each demand generator + two transit categories) and two isochrones
- one demographics run: Census call, or up to 3 searches, up to 4 page fetches, and 1 model extraction (a second extraction only on retry inside the researcher)
- one market run: up to 3 searches, up to 3 page fetches, and 1 model extraction (plus one retry)
- the adviser model itself, up to 12 steps

`researchSiteContext` is extra and, when search is configured, adds Overpass, ThinkHazard, USGS, and up to 2 more searches. The product’s “select research” rule is not implemented for the fit path. The prompt requires the full trio every time.

Demographics questions are forced even when a stored result exists, so the model cannot skip the tool. The tool itself avoids a second web lookup when reuse rules pass. Market and site context are not forced by `prepareStep`.

Without `DEEPSEEK_API_KEY`, both researchers return a failed empty result and the adviser prompt forbids invented census figures. US demographics can still run with `US_CENSUS_API_KEY`.

## Score-dependent behavior to preserve if scores stay internal

Do not delete score fields without checking:

- `SiteAssessment` schema (`lib/assessment/schema.ts`): dimension `score` and travel-area `score`
- `scoreCompetition`, `scoreAccessibility`, `scoreAmenities`, and `deriveFindings` in `lib/assessment/methodology.ts`
- tests in `lib/assessment/methodology.test.ts` and `lib/assessment/report.test.ts`
- saved JSON on `analyses.assessment` for existing users
- `assessmentForAdviser`, which already omits travel scores and does not send dimension scores
- `evaluateSuitability`, which uses `reachRatio` and listing counts, not dimension scores
- `amenityStatuses` in `lib/assessment/report.ts`, which uses targets and counts, not the amenity score

The report UI is already score-free. The remaining user-facing risk is the adviser paraphrasing methodology findings if those strings are put back into the model payload, and suitability copy that still behaves like a walk-in test for high walk-weight templates.

## Overlaps

- `assessSite` and `findNearbyPlaces` both hit Mapbox category search.
- Market research and the adviser’s `webSearch` both search the web, with different jobs, but the fit prompt tells the adviser not to use web search to count businesses and the tool description limits chat search to projects. Market research is the only demand search on a fit turn.
- `selectDemographicPages` is shared by demographics and market research, so market evidence is filtered with a census-oriented ranker.
- People and market “dimensions” inside the assessment duplicate, in name only, the later researchers. The dimensions are hard-coded gaps. The researchers are the real path. Suitability reads the researchers, not those dimensions.
- Hotel rules are copied in three places: adviser prompt, `marketSearchQueries`, and `hotelEvidence`. Other businesses have no equivalent trio.

## Conflicts with existing docs

`docs/features.md` matches the code on: no score on the brief, `assessmentForAdviser`, listing caps, hotel caution in the guided prompt, Census versus web demographics, and hazard geography caveats.

It conflicts with this product direction, and in one place with the code:

- It presents a Mapbox picker list as the business-type system. The product says Mapbox categories must not define scope.
- Its dedicated-template sentence omits `hotel`, which is in `TEMPLATES`.
- It describes a five-section brief. The product brief has nine questions, including online opportunity.
- It says the assistant does not present a score, which is true of the UI, while `significant_concerns` / “Serious risks to check first” is listed as a stance the rules do not currently produce.

## Missing capabilities

- Business identity independent of a Mapbox category, including free-text offer and customer description.
- Indirect and complementary sets for businesses outside the seven templates.
- Research selection by business and acquisition strategy. The fit path always runs three heavy tools and skips hazards.
- Indicator profiles beyond coffee, childcare, clinic, and fitness. Hotels do not get a demographic profile. Online businesses do not get a logistics profile in demographics.
- Online opportunity research that separates search interest, visibility, discussion, and transactions.
- Delivery or service reach beyond a single 10-minute drive: residential coverage inside the isochrone, competitors inside that area, and logistics limits.
- Use of `promotion` anywhere except the prompt.
- Use of `purchase` inside `evaluateSuitability` and the generic demand generators.
- A status path that surfaces serious hazard or operational concerns. Hazards are not inputs to `decideStatus`.
- Property-level hazards and local hazard providers (`LOCAL_PROVIDERS` is empty).
- Reliable local commercial statistics. The market researcher must not invent them when pages do not state them. Many cities will correctly return a gap.

## Risks of changing the architecture

- `readSuitability` and `AssessmentView` share `evaluateSuitability`. Changing status rules changes saved-report rendering for old JSON as well as new chats, because suitability is computed at read time. Old assessments with a different `templateRevision` or `methodologyVersion` already get an “older method” insufficient item.
- Forcing fewer tools on fit questions changes answers owners already see. Tests around prompts, suitability, and market queries need to move with the prompt.
- Removing score calculations changes `deriveFindings` strings stored on new assessments. Old rows keep old strings. The model does not receive those strings today via `assessmentForAdviser`.
- Replacing the Mapbox picker with a free-text business type breaks `getAnalysisTemplate`, direct-competitor ids in `formatMapContext`, and guided prompts until a mapping layer exists.
- Widening `webSearch` so the adviser can research competitors or demand on its own would bypass page verification in the specialists and can double search cost.
- Raising default research (adding site context to every fit question) increases Overpass and search load. The current prompt avoids that on purpose.
