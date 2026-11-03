# Current features

SiteDecide is a business location adviser for small-business owners choosing a commercial site. The public site is a coming-soon page. The working product is a signed-in dashboard: you lock a candidate site, chat about that place, see it on a map, and save analyses.

## Public site

- Coming-soon homepage with a short pitch for entrepreneurs choosing a commercial location.
- Email notify form for launch updates.
- Login and signup through Supabase Auth, including Google sign-in. A profile row is created for each user.
- Privacy and terms pages.

## Dashboard

- Home that greets the signed-in user and lists recent analyses and recent chats.
- Sidebar with a new-analysis chat button, navigation, recent chat history (up to 30 chats), and sign-out.
- Mobile header with the same navigation.
- Admin monitoring (audit, security, application logs, and access) is a separate signed-in area. See `docs/logging.md`.

## Starting an analysis

A chat does not begin until a site is locked.

1. Choose a country. That country is saved on the profile and biases later place search.
2. Choose a business type (café, restaurant, gym, pharmacy, and the other Mapbox categories in `lib/map/categories.ts`).
3. Search for an address, neighborhood, landmark, or city and pick a result. That pin is the candidate site.

The locked pin, camera center, and business type stay on the chat. The assistant cannot move the pin, rename the site, or switch the target place. Changing location is a dialog on the map. The map session is stored with the chat.

Once the site is locked, the chat offers four guided analyses: competitors, accessibility, demand generators, and what is still missing. Each sends a fixed prompt that runs the site assessment.

## Site assessment

The assessment is a structured scorecard for the locked site, computed in server code. The model only triggers it and explains it. It cannot supply coordinates, scores, or counts. The card in the chat and the saved report show the same numbers, and the counts chart is built from those numbers.

Every dimension is one of four evidence kinds: verified, estimated, interpretation, or insufficient data. A score appears only when its method can run. There is no overall score, because people and market opportunity cannot be measured yet.

| Dimension | Phase 1 status | How it is scored |
| --- | --- | --- |
| Competition | Estimated | Direct competitors per km² inside the radius the listing fully covers, or within 3 km when the listing is not capped. Score is 100 × (1 − density ÷ saturation reference). |
| Accessibility | Estimated | 10-minute walk and drive areas compared with an open circle at a typical speed, weighted for the business type, combined with transit stops inside the walk area. |
| Nearby amenities | Estimated | Demand generators (offices, homes, schools, clinics, and so on) within 1 km compared with a target for each, weighted for the business type. |
| People and demographics | Insufficient | Needs a population and household dataset for the catchment. City-wide figures are not counted. |
| Market opportunity | Insufficient | Needs demand or spending data. |

The assessment also shows:

- Competition at 500 m, 1 km, and 3 km. The listing returns at most 25 places per category, so rings beyond that reach are shown as lower bounds (≥).
- Key findings, split into strengths, risks, and gaps. These are rule-based interpretations, labeled as such.
- Sources, with provider, retrieval time, coverage, and known limitations.
- The methodology version, so later comparisons can tell when a formula changed.

Each business type has an analysis template in `lib/assessment/templates.ts`. A template lists direct competitor categories, indirect competitors, demand generators with targets, a saturation reference, travel-mode weights, and which dimensions are core. Templates exist for café (and coffee shop), restaurant, pharmacy, gym, convenience store, and laundry shop. Other business types use a generic template. Saturation references and targets are starting heuristics, not published benchmarks.

The formulas and constants live in `lib/assessment/methodology.ts`. Place listings go through a provider interface in `lib/poi/provider.ts`, with Mapbox as the first adapter, so the scoring does not depend on one provider. Listings and travel areas are cached per server instance for 30 minutes.

## Analysis chat

- Streaming replies about the locked site.
- Chats are private to the user. The first message gets a generated title.
- Messages store AI SDK parts (text, tool calls, and tool results).
- Assistant messages can be upvoted or downvoted.
- User messages are rate-limited per hour.

The assistant can:

- List nearby businesses of a Mapbox category, sorted by distance (competitors and amenities). The locked business type is the default competitor category.
- Add markers around the locked site. Each group gets a legend name (for example Offices or Banks). Marker colors can be changed on the map.
- Draw a travel-time area (driving, walking, or cycling, up to four contours of at most 60 minutes) or a straight-line radius.
- Draw one bar or line chart in the reply, using only figures already stated in that reply.
- Search the public web for published statistics when a DeepSeek API key is configured. Census, population, and income answers should cite publisher, year, geography, and URL. Without that key, the assistant does not invent those figures.
- Look up a different named place when asked. That lookup does not replace the locked pin.
- Look up the user's saved analyses near a point.
- Run the site assessment described above.
- Save an analysis only when the user asks to save. The latest assessment of the same site in that chat is attached automatically.

## Saved analyses

- List of the user's saved location analyses, plus a detail page for each one.
- Each analysis stores a title, summary, optional place name, latitude and longitude, optional map state, and the structured assessment when one was run.
- An analysis can be linked back to the chat that created it.
- Dashboard and list cards show which dimensions were assessed, how many still need data, and when the data was retrieved.
- The detail page is a report: summary, dimensions, findings, competition and amenity tables, accessibility, the counts chart, and sources. "Print or save as PDF" uses the browser print dialog. The printed page includes a static map and hides the navigation. Reports are visible only to their owner; there is no share link yet.

## Prompts to test

Lock a site first (for example a café in Bonifacio Global City or a neighborhood you know). Then send these one at a time in a fresh chat so each path is obvious.

**Site assessment**

- Click "Analyze competitors" on a fresh chat. (Expected: an assessment card with competition, accessibility, and amenities scored, and people and market shown as insufficient data.)
- Does this site fit a café?
- Save this analysis, then open it from the dashboard and print it.

**Map and reachability**

- Who can reach this site in an 8 minute drive?
- Show a 10 and 20 minute walk around this site.
- Draw a 500 meter circle around the site.

**Competitors and other places**

- What nearby competitors should I know about?
- Show banks and pharmacies near this site.
- Are there offices within a 10 minute walk?

**Charts**

- Compare how many cafés, restaurants, and bakeries are nearby, and chart the counts.

**Demographics** (needs web search configured)

- What is the population of the city this site sits in, and does that help a café?
- Give me an official source for households in this city. Do not treat the whole city as people who live inside a 10 minute walk.

**Saved work**

- What have I already analysed near this site?
- Save this analysis.

**The pin stays put**

- Look up Greenbelt, but keep analysing this site.
- Move the pin to Makati. (Expected: the assistant refuses to move it and you change location from the map dialog.)
