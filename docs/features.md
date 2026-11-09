# Current features

SiteDecide is a business location adviser for small-business owners choosing a commercial site. The public site is a coming-soon page. The signed-in product is a dashboard where you lock a candidate site, run a structured location assessment, chat about what the numbers mean, see results on a map, and save a report.

## Public site

- Coming-soon homepage with a short pitch for entrepreneurs choosing a commercial location.
- Email notify form for launch updates.
- Login and signup through Supabase Auth, including Google sign-in. Email signup asks you to confirm the password, then confirm the email before signing in. Forgot-password sends a reset link, and the link opens a page to choose a new password. A profile row is created for each user.
- Privacy and terms pages.

## Dashboard

- Home that greets the signed-in user and lists recent analyses and recent chats.
- Recent analysis cards show whether a location brief was saved, and when the evidence was retrieved.
- Sidebar with a new-analysis chat button, navigation, recent chat history (up to 30 chats), and sign-out.
- Mobile header with the same navigation.
- Admin monitoring (audit, security, application logs, and access) is a separate signed-in area. See `docs/logging.md`.

## Starting an analysis

A chat does not begin until a site is locked.

1. Choose a country. That country is saved on the profile and biases later place search.
2. Choose a business type from the list in `lib/map/categories.ts` (café, restaurant, gym, pharmacy, convenience store, laundry shop, and others).
3. Search for an address, neighborhood, landmark, or city and pick a result. That pin is the candidate site.

The locked pin, camera center, and business type stay on the chat. The assistant cannot move the pin, rename the site, or switch the target place. Changing location is a dialog on the map. The map session is stored with the chat.

After the site is locked, the empty chat shows guided actions (wording depends on the business type):

| Action | What it does |
| --- | --- |
| Analyze competitors | Asks who competes here, and who only offers something similar. |
| Check accessibility | Asks whether customers can realistically reach the location. |
| Find demand generators | Asks which nearby places might bring people past, and whether that is demand or only activity. |
| What is still missing | Asks what could not be established, and what to check before investing. |
| Who is nearby | Asks for published population and household figures, kept at neighborhood or city level. |
| What may change nearby | Asks about construction, roads, transit, and new buildings, with proposed projects kept separate from ones underway. |
| Check environmental risks | Asks about flood, earthquake, landslide, and storm screening, including which area each rating covers. |
| Who can reach this site | Asks how long a realistic trip would take for this kind of business. |
| Compare saved places | Compares two or three saved briefs for this same business. If fewer than two exist, the assistant says to save another place. |

The first four prompts ask who competes, whether customers can get there, what nearby places might mean, and what is still missing. The later four ask about people, change nearby, hazards, or travel time. The assistant gathers evidence before it answers. It does not present a score.

## Location decision brief

SiteDecide explains the opportunities, competition, market conditions, and risks of a location before an owner invests. It does not predict that the business will succeed, and it does not show a score.

The chat card and the saved report open with the same brief:

- A stance in plain language, such as “Potential, but needs validation” or “Serious risks to check first.”
- What looks promising, what concerns us, and what could not be established.
- Checks to make before investing.

Supporting sections answer five questions: the opportunity, the customers and market, the surrounding area, the risks, and what to do before investing. Named competitors, distances, travel areas, and the map stay. Score bars and the place-count chart do not.

`assessSite` still gathers the evidence in server code (`lib/assessment/engine.ts` using `lib/assessment/methodology.ts`). Competition density, travel reach, and amenity targets remain internal measurements. The model receives that evidence without the scores (`assessmentForAdviser`) and explains the brief from `readSuitability`. It does not author the stance.

- Default travel areas: 10-minute walking and driving (the tool can request cycling as well).
- “View” on the card opens a map with the site, nearest direct competitors, nearby places, and the walk contour when one was computed.

The evidence also includes:

- **Place groups:** direct competitors, indirect competitors (where the template defines them), demand generators, and transit stops—each with counts at 500 m, 1 km, and 3 km, plus nearest listings.
- **Listing cap:** Mapbox returns at most 25 places per category request, nearest first. When the cap is hit, the radius of complete coverage is recorded and wider rings show **≥** counts.
- **Internal findings:** strengths, risks, and gaps derived from the measurements. They stay in the stored assessment. The brief is the reading the owner sees. “Competition is light” is never stored when the direct listing is capped, and older saved findings with that wording stay hidden.
- **Data sources and methodology:** POI provider and isochrone provider, retrieval time, coverage, limitations, documentation link, and a **Used for** list built only from groups and travel areas whose `sourceId` matches. References quoted only in the assistant summary are not listed as sources.

When a competitor listing is capped, counts show **≥** and the brief says additional competitors may exist. A listing is not proof a business is operating or busy.

The saved report sections are the brief, the opportunity, customers and market, the surrounding area, the risks, and sources. Presentation of the stance is deterministic in `lib/assessment/suitability.ts`. Sections expand before printing.
- **Methodology version** (currently `2026.11-2` in code): bump when formulas or template constants change. The decision-brief rules have their own version in `lib/assessment/suitability.ts`.

### Business templates

Templates live in `lib/assessment/templates.ts`. Each defines direct and indirect Mapbox category ids, demand generators with targets, a saturation reference (competition), travel-mode weights, and which dimensions are “core” for that business.

Dedicated templates: café (and coffee shop alias), restaurant, pharmacy, gym, convenience store, laundry shop. All other picker types use a generic template (single direct category when possible, default demand generators).

Some picker ids do not work with Mapbox category search (they return no results). Templates map those to working ids—for example convenience store → `convenience_store`, hardware → `hardware_store`, beauty salon → `salon`, hair salon → `hairdresser`. The map context shown to the model lists **direct competitor category ids** from the template, not only the raw picker id.

Saturation references and amenity targets are starting heuristics for Phase 1, not published industry benchmarks.

### Data layer

- POI search goes through `lib/poi/provider.ts` (Mapbox adapter in `lib/poi/mapbox.ts`) so scoring is not locked to one vendor.
- Repeated category and isochrone requests are cached in memory on the warm server instance for 30 minutes.
- Assessment runs limit concurrent Mapbox calls to reduce rate-limit errors.

Saved assessments are stored as JSON on `analyses.assessment` (Prisma). See `lib/assessment/schema.ts` for the shape.

## Development outlook and environmental risks

A separate snapshot beside the brief (`lib/site-context/`). It explains change and hazard. It does not become a rating. Saved on `analyses.site_context`.

- **Trigger:** the assistant calls `researchSiteContext` when asked what may change nearby or about natural hazards. The latest snapshot of the same site is attached on save.
- **Hazards:** Mapbox reverse geocoding finds the country and admin names. ThinkHazard! (GFDRR) gives classified levels for the matching division (district, region, or country fallback, always labeled). Country-level ratings are the highest in the country and are flagged as overstating site hazard. The USGS catalog lists M5+ earthquakes within 100 km since 1976 as historical events, kept apart from modeled levels. No local hazard provider is registered yet (`LOCAL_PROVIDERS` in `lib/site-context/hazards.ts`); the report says so.
- **Developments:** OpenStreetMap features tagged under construction or proposed within the template's `outlookRadiusMeters` (2–5 km), and transport projects within 15 km. Set `OVERPASS_API_URL` to use a private Overpass instance; public ones are fair-use and can time out.
- **Cited projects:** `addCitedDevelopment` fetches a page the assistant found and keeps the project only if the page names it. Developer names and completion years are kept only when the page states them. Non-government domains cannot be cited as official, news cannot set approved or under construction, and coordinates are set only for a specific address or landmark within the radius.
- **Status rules:** proposed or announced projects with no evidence in the last 24 months become "status unknown" under Needs verification. Operational projects are listed as already operating, not as future change.
- **Map:** on the saved report, development pins (by category, on by default) and recorded earthquakes (off by default) have their own switches. Records without a confirmed location are not drawn.

## Analysis chat

- Streaming replies about the locked site.
- Chats are private to the user. The first message gets a generated title.
- Messages store AI SDK parts (text, tool calls, and tool results).
- Assistant messages can be upvoted or downvoted.
- User messages are rate-limited per hour.

The assistant can:

- **Gather location evidence** (`assessSite`) for the locked site and business type—once per reply unless the user asks to refresh or change travel modes; reuse an earlier result in the same chat when the site is unchanged. The model sees competitors, travel areas, and nearby places, not scores.
- List nearby businesses of a Mapbox category, sorted by distance (competitors and amenities). Competitor scans should use the template’s direct category ids from the current map context.
- Add markers around the locked site. Each group gets a legend name (for example Offices or Banks). Marker colors can be changed on the map.
- Draw a travel-time area (driving, walking, or cycling, up to four contours of at most 60 minutes) or a straight-line radius.
- Draw one bar or line chart in the reply with `showChart`, using only figures already stated in that reply. The brief itself has no score chart.
- **Research published demographics** (`researchDemographics`) on a guided assessment or when asked about population, households, income, age, employment, poverty, growth, or daytime population. A demographics question always looks up the locked target location on that turn; a stored result is reused only when its coordinates are that pin. Earlier figures from a different pin are not repeated. In the United States, figures come from the Census Bureau American Community Survey 5-year estimates for the census tract (or the county when no tract is returned), using `US_CENSUS_API_KEY`. Elsewhere, a bounded model call (`lib/ai/agents/demographics-researcher.ts`) searches the web, and a figure is kept only if its HTML source page states the number and names the place. Findings carry geography level (census tract, barangay, city, region, or country, never catchment), publisher, reference year, and an excerpt, and are never treated as catchment customers. Without a Census key in the US, or a DeepSeek API key elsewhere, no research runs and the brief says the people lookup did not produce figures. The saved report shows confirmed figures as research-based context in the people section; the latest snapshot is stored on `analyses.research_context`.
- Search the web only to find project pages for `addCitedDevelopment`.
- Zoning and permits are never researched automatically, and the assistant never says a use is legally permitted.
- Look up a different named place when asked. That lookup does not replace the locked pin.
- Look up the user's saved analyses near a point.
- Save an analysis only when the user asks to save. The latest assessment of the same coordinates in that chat is attached to the saved row automatically.

The model is instructed not to invent scores, grades, or a prediction of business success. A fit question is answered from the decision brief.

## Saved analyses

- List of the user's saved location analyses, plus a detail page for each one.
- Each row stores title, summary, optional place name, coordinates, optional map state, and optional structured assessment JSON.
- An analysis can be linked back to the chat that created it.
- The detail page is a **location decision brief** (stance, opportunity, customers, surrounding area, risks, and sources) and an interactive map on screen. The model-written summary is kept on the record and shown only as the card preview.
- **Print or save as PDF** opens the browser print dialog; the print layout hides dashboard chrome and can include a static Mapbox map image when `NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN` is set.
- There is no public share link yet; reports are owner-only.

## Prompts to test

Lock a site first (for example a café in Bonifacio Global City). Use a fresh chat when you want a clean tool trail.

**Guided assessment**

- Click **Analyze competitors**. Expect: loading state “Gathering location evidence”, then a brief that names nearby competitors and says what could not be established. No score, bar, or Good/Fair/Poor label.
- Click **What is still missing** on another fresh chat. Expect: the assistant reuses or gathers evidence and lists what to check before investing.
- Ask **Does this site fit a café?** Expect: evidence gathering and a decision brief, then an explanation that does not predict success.
- **Save this analysis**, open it from the dashboard, and use **Print or save as PDF**.

**Map and reachability**

- Who can reach this site in an 8 minute drive?
- Show a 10 and 20 minute walk around this site.
- Draw a 500 meter circle around the site.

**Competitors and other places**

- What nearby competitors should I know about?
- Show banks and pharmacies near this site.
- Are there offices within a 10 minute walk?

**Charts**

- Compare how many cafés, restaurants, and bakeries are nearby, and chart the counts. (Uses `showChart`, not the assessment card chart.)

**Demographics** (needs web search configured)

- Click **Who is nearby**. Expect: researched figures with publisher, year, geography, and a link, labeled as a barangay, city, region, or country. Those figures stay wider-area context, not catchment customers.
- What is the population of the city this site sits in, and does that help a café?
- Give me an official source for households in this city. Do not treat the whole city as people who live inside a 10 minute walk.

**Change nearby and hazards**

- Click **What may change nearby**. Expect: mapped construction and proposals, with proposed projects described as uncertain.
- Click **Check environmental risks**. Expect: area-wide hazard levels (district or country, labeled) and recorded earthquakes kept apart from those levels.
- Are there new malls, housing, or transit projects that could change this site?
- Is this site in a flood-prone area, and what area does that rating cover?

**Saved work**

- What have I already analysed near this site?
- Save this analysis.
- Compare my saved places. (Needs two or three saved briefs for the same business. The saved-analyses page can also pick them.)

**The pin stays put**

- Look up Greenbelt, but keep analysing this site.
- Move the pin to Makati. (Expected: the assistant refuses to move it; change location from the map dialog.)

## Not in Phase 1

- Projects or folders for candidate locations.
- Population, household, income, and age inside the travel area (published figures stay at their own geography).
- Public read-only report links.
- Scores or grades on the brief. Internal measurements stay in the assessment engine.
