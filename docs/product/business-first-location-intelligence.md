# Business-first location intelligence

This is the product reference for SiteDecide. Future product and engineering decisions should follow it. Where older documents disagree, this file wins for product intent. Implementation status is recorded separately in `docs/architecture/location-adviser-audit.md`.

## Vision

SiteDecide helps small-business owners and first-time entrepreneurs decide whether a location is worth considering for the business they intend to run.

The question the product answers is:

**Can this location work for my business?**

The positioning is:

**Not just where people are. But where your customers could come from.**

A useful answer connects three things: what the business sells and who needs it, what the place makes easier or harder, and how the owner plans to attract and serve customers. Counts of residents, nearby businesses, or travel-time area are supporting evidence. They are not the answer.

## Target users

- Owners choosing a first or next physical site.
- First-time entrepreneurs who are not market researchers.
- Operators whose customers may walk in, order delivery, book online, or buy from a wider area.

SiteDecide explains evidence in plain language and names what still has to be checked before money is committed. It does not replace a lease review, a permit filing, or a site visit.

## Problems to solve

1. **A busy or accessible place can still be a poor fit.** Good roads, many nearby establishments, and a large population do not establish that this business will find customers there. Interpretation has to be specific to the offer.
2. **Population is not a customer list.** A karinderia, a hotel, a dental clinic, and an online clothing business need different people and different published indicators. The same demographic table must not be treated as demand for every business.
3. **Foot traffic is not the only way customers arrive.** Walk-in, delivery, bookings, social and search discovery, shipping, and mixed models change which location facts matter.
4. **Nearby businesses are not all competitors.** Direct competitors, indirect competitors, complementary businesses, and places that generate visits have to stay distinct. Presence is not saturation, and absence is not an open market.
5. **Map coverage is not the market.** Mapbox listings help with geography and nearby establishments. They do not measure demand, purchasing behavior, profitability, exact foot traffic, online demand, or whether a competitor is busy. A missing listing is not proof that nobody operates there.
6. **Owners need a next step, not only a summary.** The product should say what to verify before investing: local demand, competitor positioning, rent and operating cost, property condition, pedestrian activity, delivery feasibility, permits, and other checks that depend on the business.

## Business, location, and customer acquisition

Every reading should hold these three elements together.

### The business

Understand the offer, not only a category label. Two cafés can differ: a neighborhood café that lives on walk-ins, a delivery café promoted on social platforms, and a specialty coffee business drawing from a wider area. The same split exists in other industries.

The adviser should be able to say:

- what is being sold
- who could need it
- which needs it addresses
- which businesses compete for those customers
- which location traits matter to operations

The locked business category is a starting label. It is not a full description of the offer. When the owner describes a more specific model, that description overrides a generic category assumption.

### The location

Understand the physical and commercial setting:

- nearby establishments
- residential and commercial surroundings
- groups of people who might become customers
- access and transportation
- competitors and complementary businesses
- demographic indicators that are relevant to this business
- infrastructure and developments
- environmental and operational risks

### Customer acquisition

Understand how the owner intends customers to discover and buy. Channels include:

- walk-in traffic and storefront visibility
- Facebook, TikTok, and other social platforms
- Google Search and Google Maps
- websites and online marketplaces
- food delivery platforms
- online bookings and appointments
- referrals and local communities
- nationwide shipping and ecommerce
- a mix of online and offline channels

A delivery-focused business can be worth considering where foot traffic is weak, if delivery coverage, the customer base, competition, and operating conditions support it. An online business may serve people far from the pin, so suppliers, shipping, logistics, and operating cost can matter more than the shops next door. Online marketing does not erase location limits. Both the place and the acquisition plan have to be in the answer.

## Who the product is for, by business type

Supported scope is any business that benefits from understanding its location, surroundings, potential customers, competition, operations, or ways of acquiring customers.

The examples below are illustrations, not a closed catalog:

| Group | Examples |
| --- | --- |
| Food | Restaurants, cafés, karinderia, lechon manok, bakeries, food stalls |
| Retail | Convenience stores, clothing shops, hardware stores, specialty shops |
| Healthcare | Dental clinics, medical clinics, pharmacies |
| Hospitality | Hotels, resorts, hostels, other accommodation |
| Beauty and wellness | Salons, spas, fitness studios |
| Automotive | Car washes, repair shops, dealerships |
| Education | Tutorial centers, training centers, schools |
| Professional services | Offices, agencies, other service providers |
| Online with a physical base | Businesses that ship, fulfill, or operate from a site while selling beyond the neighborhood |
| Other location-dependent businesses | Any offer where place, customers, competition, or acquisition still matter |

A business stays in scope even when Mapbox has no precise category for it. Informal, local, or newly named formats (for example a karinderia or a tutorial center) are still in scope. The owner should be able to describe the business in words. A Mapbox category, when one fits, is evidence for nearby-place search. It is not the boundary of the product.

## Operating models

SiteDecide should treat at least these patterns, including combinations:

| Model | What the location reading should emphasize |
| --- | --- |
| Walk-in | Short trips, visibility, generators of visits, direct competitors nearby |
| Delivery or visit-to-customer | Driving or riding coverage, residential or workplace demand inside that area, delivery competitors, rider access |
| Online orders and shipping | Suppliers, shipping and logistics, a workable operating base, costs; foot traffic is not the demand test |
| Bookings and appointments | How people discover the service, travel to the site, and which providers they already use |
| Hybrid | Which finding supports which channel, kept separate |

National search interest, a trending product, or the existence of competitor social accounts is not the same as paying customers at this pin. Search interest, online visibility, consumer discussion, and completed transactions stay distinct. Do not claim online demand because a category is popular.

## Evidence sources

### Mapbox

Use Mapbox for coordinates, place labels, nearby establishments by category, and travel-time areas. Treat results as listings: coverage varies by country and city, informal businesses may be missing, and each category request returns a capped nearest set.

Never read an empty or capped category result as proof that competitors or opportunities do not exist.

### Other research

Use published pages, official statistics, and hazard or development sources when Mapbox cannot answer the question. Typical gaps Mapbox cannot close:

- actual customer demand
- purchasing behavior and willingness to pay
- profitability or how busy a competitor is
- exact pedestrian counts
- online market demand and transactions
- confirmed future projects beyond mapped construction
- property-level hazard and permit status

If a lookup fails or a page cannot be checked, say the lookup failed. Do not invent a figure, and do not treat failure as “nothing is published” or “there is no opportunity.”

### What SiteDecide can establish

- Which listed businesses of selected categories are near the pin, with distances, and when that list is only a minimum.
- How large a typical walking, driving, or cycling area is, under modeled conditions rather than live traffic.
- Published demographic figures for an administrative area, with publisher, year, and geography, when a source can be checked.
- Published market indicators that survive a check against an opened page.
- Mapped construction or proposals, and cited projects that a fetched page actually names.
- Area-wide hazard screening and recorded earthquakes, labeled with the geography they cover.

### What SiteDecide cannot establish

- That the business will succeed, fail, or be profitable.
- That residents inside a city, barangay, or census tract will become customers.
- Exact foot traffic, rents, or occupancy.
- That a listed business is open, busy, or well positioned.
- Legal permission to operate. Zoning and permits are confirmed with the local planning or business permits office.
- Property-level flood, earthquake, or landslide exposure. Area ratings are screening, not a clearance for the address.
- Online demand from popularity alone.

Missing evidence is an unknown. It is not a negative finding.

## User-facing result

The main output is a **Business Location Decision Brief**. It should help the owner understand:

1. **Overall assessment.** Is this location worth considering for the intended business, based on available evidence?
2. **Potential customers.** Who could realistically become customers, and where might they come from?
3. **Local opportunities.** Which characteristics of the surrounding area could support the business?
4. **Online opportunities.** Can the business reach customers beyond the immediate neighborhood, and what was actually observed?
5. **Competition.** Which businesses are relevant competitors, and where might differentiation be possible?
6. **Accessibility and operations.** Can customers, employees, suppliers, and delivery services reach and use the location?
7. **Risks and limitations.** What could make this location unsuitable?
8. **Missing evidence.** What could not be established?
9. **Before investing.** What should the owner investigate or validate next?

Use short, practical language. Do not guarantee success. Do not lead with research methods or data gaps. Do not present an overall investment score.

Numerical measurements inside the assessment engine may remain as internal evidence. The owner should see what those measurements mean. For example, road access is explained as easier reach for customers and riders, with traffic and parking still to check. Several similar businesses nearby are explained as an existing market to study, not as a competition score.

## Product principles

- Start from the owner’s business and question.
- Select research that the business, place, and acquisition plan actually need. Do not run every researcher on every question.
- Specialists return evidence. The location adviser explains it. Specialists do not issue a competing recommendation.
- For an important finding, say what it shows about the place, why it matters to this business, how it could affect customers or acquisition, whether it is an opportunity, a concern, or an unknown, and what to verify.
- Reuse a completed result for the same locked site unless the owner asks to refresh it.
- Prefer official statistics and pages that state the figure. Keep estimates, listings, and interpretations distinct.
- Many competitors can still be an opportunity. Few competitors can mean weak demand. Easy access does not mean the rent works.
- A serious hazard and a real opportunity can both be true. Do not fold hazards into a rating.
- Proposed projects are uncertain. Stale citations need verification.

## Non-goals

- Predicting business success or producing an overall investment score.
- Replacing a site visit, a rent negotiation, or a permits check.
- Treating Mapbox’s category list as the list of businesses SiteDecide can advise.
- Inventing market size, revenue, purchasing power, or customer demand.
- Researching zoning unless the owner asks, and never stating that a use is legally allowed.
- Showing Good, Fair, Poor, or a rating out of 100 as the product’s answer.

## Relationship to current documentation

`docs/features.md` describes the shipped chat, brief, and data sources. It still frames the product as a commercial-site assessment centered on a fixed Mapbox business picker and a five-part brief (opportunity, customers and market, surrounding area, risks, before investing). That document is accurate as a feature inventory only where it matches the code. Product intent in this file is broader: any location-relevant business, explicit customer acquisition, and a nine-part decision brief that includes online opportunity as its own question. Do not treat `docs/features.md` as the product strategy.
