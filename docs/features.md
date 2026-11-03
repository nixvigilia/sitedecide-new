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
- Save an analysis only when the user asks to save.

## Saved analyses

- List of the user's saved location analyses, plus a detail page for each one.
- Each analysis stores a title, summary, optional place name, latitude and longitude, and optional map state.
- An analysis can be linked back to the chat that created it.

## Prompts to test

Lock a site first (for example a café in Bonifacio Global City or a neighborhood you know). Then send these one at a time in a fresh chat so each path is obvious.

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
