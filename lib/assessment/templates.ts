import type { DimensionId } from "@/lib/assessment/schema";
import { findBusinessCategory } from "@/lib/map/categories";
import type { IsochroneProfile } from "@/lib/map/schema";
import { withArticle } from "@/lib/utils";

/** Search Box category ids that work with `/search/searchbox/v1/category/{id}`. */
type CategoryRef = { id: string; label: string };

export type DemandGenerator = CategoryRef & {
  /** Count within 1 km that earns full marks for this generator. */
  target: number;
  weight: number;
};

export type AnalysisTemplate = {
  id: string;
  label: string;
  /** Plural noun for the business, used in findings and prompts. */
  plural: string;
  direct: CategoryRef[];
  indirect: CategoryRef[];
  demand: DemandGenerator[];
  /**
   * Direct competitors per square kilometre treated as fully saturated.
   * A starting heuristic for Phase 1, not a published benchmark.
   */
  saturationPerKm2: number;
  /** Relative weight of each travel mode in the accessibility score. */
  travelWeights: Partial<Record<IsochroneProfile, number>>;
  relevance: Record<DimensionId, "core" | "supporting">;
  /**
   * How far nearby developments are researched. A starting heuristic, not a
   * benchmark. Not used by any score.
   */
  outlookRadiusMeters: number;
  /** Present on assessments computed with this template set. Older saves omit it. */
  revision?: string;
};

export const ASSESSMENT_TEMPLATE_REVISION = "2026.11-2";

const TRANSIT: CategoryRef[] = [
  { id: "bus_stop", label: "Bus stops" },
  { id: "public_transportation_station", label: "Transit stations" },
];

const OFFICE = { id: "office", label: "Offices" };
const HOMES = { id: "apartment_or_condo", label: "Apartments and condos" };

const TEMPLATES: AnalysisTemplate[] = [
  {
    id: "cafe",
    label: "Café",
    plural: "cafés",
    direct: [
      { id: "cafe", label: "Cafés" },
      { id: "coffee_shop", label: "Coffee shops" },
    ],
    indirect: [
      { id: "bakery", label: "Bakeries" },
      { id: "fast_food", label: "Fast food" },
      { id: "convenience_store", label: "Convenience stores" },
    ],
    demand: [
      { ...OFFICE, target: 15, weight: 2 },
      { id: "coworking_space", label: "Coworking spaces", target: 2, weight: 1 },
      { id: "university", label: "Universities", target: 1, weight: 1 },
      { ...HOMES, target: 5, weight: 1 },
    ],
    saturationPerKm2: 60,
    outlookRadiusMeters: 3_000,
    travelWeights: { walking: 0.7, driving: 0.3 },
    relevance: { market: "core", competition: "core", accessibility: "core", people: "core", amenities: "core" },
  },
  {
    id: "restaurant",
    label: "Restaurant",
    plural: "restaurants",
    direct: [{ id: "restaurant", label: "Restaurants" }],
    indirect: [
      { id: "fast_food", label: "Fast food" },
      { id: "food_court", label: "Food courts" },
      { id: "cafe", label: "Cafés" },
    ],
    demand: [
      { ...OFFICE, target: 10, weight: 1 },
      { ...HOMES, target: 8, weight: 1 },
      { id: "shopping_mall", label: "Shopping malls", target: 1, weight: 1 },
      { id: "hotel", label: "Hotels", target: 2, weight: 1 },
    ],
    saturationPerKm2: 80,
    outlookRadiusMeters: 3_000,
    travelWeights: { walking: 0.5, driving: 0.5 },
    relevance: { market: "core", competition: "core", accessibility: "core", people: "core", amenities: "core" },
  },
  {
    id: "hotel",
    label: "Hotel",
    plural: "hotels",
    direct: [{ id: "hotel", label: "Hotels" }],
    indirect: [
      { id: "hostel", label: "Hostels" },
      { id: "motel", label: "Motels" },
      { id: "resort", label: "Resorts" },
    ],
    demand: [
      { id: "tourist_attraction", label: "Tourist attractions", target: 2, weight: 1 },
      { id: "museum", label: "Museums", target: 1, weight: 1 },
      { id: "bus_stop", label: "Bus stops", target: 2, weight: 1 },
    ],
    saturationPerKm2: 30,
    outlookRadiusMeters: 5_000,
    travelWeights: { walking: 0.5, driving: 0.5 },
    relevance: { market: "core", competition: "core", accessibility: "supporting", people: "supporting", amenities: "supporting" },
    revision: ASSESSMENT_TEMPLATE_REVISION,
  },
  {
    id: "pharmacy",
    label: "Pharmacy",
    plural: "pharmacies",
    direct: [{ id: "pharmacy", label: "Pharmacies" }],
    indirect: [
      { id: "convenience_store", label: "Convenience stores" },
      { id: "supermarket", label: "Supermarkets" },
      { id: "medical_supply_store", label: "Medical supply stores" },
    ],
    demand: [
      { id: "medical_clinic", label: "Clinics", target: 3, weight: 2 },
      { id: "hospital", label: "Hospitals", target: 1, weight: 1 },
      { id: "doctors_office", label: "Doctors' offices", target: 3, weight: 1 },
      { ...HOMES, target: 8, weight: 2 },
    ],
    saturationPerKm2: 15,
    outlookRadiusMeters: 5_000,
    travelWeights: { walking: 0.5, driving: 0.5 },
    relevance: { market: "core", competition: "core", accessibility: "supporting", people: "core", amenities: "core" },
  },
  {
    id: "gym",
    label: "Gym",
    plural: "gyms",
    direct: [{ id: "fitness_center", label: "Gyms and fitness centres" }],
    indirect: [
      { id: "yoga_studio", label: "Yoga studios" },
      { id: "sports_club", label: "Sports clubs" },
      { id: "swimming_pool", label: "Swimming pools" },
    ],
    demand: [
      { ...OFFICE, target: 10, weight: 1 },
      { ...HOMES, target: 8, weight: 2 },
      { id: "university", label: "Universities", target: 1, weight: 1 },
    ],
    saturationPerKm2: 12,
    outlookRadiusMeters: 5_000,
    travelWeights: { walking: 0.4, driving: 0.6 },
    relevance: { market: "core", competition: "core", accessibility: "core", people: "core", amenities: "supporting" },
  },
  {
    id: "convenience",
    label: "Convenience store",
    plural: "convenience stores",
    direct: [{ id: "convenience_store", label: "Convenience stores" }],
    indirect: [
      { id: "supermarket", label: "Supermarkets" },
      { id: "grocery", label: "Groceries" },
      { id: "pharmacy", label: "Pharmacies" },
    ],
    demand: [
      { ...HOMES, target: 8, weight: 2 },
      { id: "bus_stop", label: "Bus stops", target: 3, weight: 1 },
      { ...OFFICE, target: 5, weight: 1 },
      { id: "school", label: "Schools", target: 1, weight: 1 },
    ],
    saturationPerKm2: 25,
    outlookRadiusMeters: 2_000,
    travelWeights: { walking: 0.8, driving: 0.2 },
    relevance: { market: "core", competition: "core", accessibility: "core", people: "core", amenities: "supporting" },
  },
  {
    id: "laundry",
    label: "Laundry shop",
    plural: "laundry shops",
    direct: [
      { id: "laundry", label: "Laundry shops" },
      { id: "dry_cleaners", label: "Dry cleaners" },
    ],
    indirect: [],
    demand: [
      { ...HOMES, target: 10, weight: 3 },
      { id: "dormitory", label: "Dormitories", target: 1, weight: 1 },
      { id: "hotel", label: "Hotels", target: 1, weight: 1 },
      { id: "university", label: "Universities", target: 1, weight: 1 },
    ],
    saturationPerKm2: 10,
    outlookRadiusMeters: 2_000,
    travelWeights: { walking: 0.7, driving: 0.3 },
    relevance: { market: "core", competition: "core", accessibility: "supporting", people: "core", amenities: "core" },
  },
];

/** Business types that share a template. */
const TEMPLATE_ALIASES: Record<string, string> = {
  coffee: "cafe",
  coffee_shop: "cafe",
  fitness_center: "gym",
  convenience_store: "convenience",
};

/**
 * Picker ids that Mapbox category search does not recognise (they return no
 * results) mapped to ids that do.
 */
const SEARCH_ID_FIXES: Record<string, string> = {
  convenience: "convenience_store",
  hardware: "hardware_store",
  beauty_salon: "salon",
  hair_salon: "hairdresser",
};

const templateById = new Map(TEMPLATES.map((template) => [template.id, template]));

export function getAnalysisTemplate(businessCategoryId: string | null | undefined): AnalysisTemplate {
  const id = businessCategoryId ? (TEMPLATE_ALIASES[businessCategoryId] ?? businessCategoryId) : null;
  const known = id ? templateById.get(id) : undefined;
  if (known) return known;

  const business = findBusinessCategory(businessCategoryId);
  const label = business?.label ?? "Business";
  return {
    id: business?.id ?? "generic",
    label,
    plural: `${label.toLowerCase()} businesses`,
    direct: business
      ? [{ id: SEARCH_ID_FIXES[business.id] ?? business.id, label: `${label} competitors` }]
      : [],
    indirect: [],
    demand: [
      { ...OFFICE, target: 10, weight: 1 },
      { ...HOMES, target: 8, weight: 1 },
      { id: "school", label: "Schools", target: 1, weight: 1 },
    ],
    saturationPerKm2: 30,
    outlookRadiusMeters: 5_000,
    travelWeights: { walking: 0.5, driving: 0.5 },
    relevance: {
      market: "core",
      competition: "core",
      accessibility: "core",
      people: "core",
      amenities: "supporting",
    },
  };
}

export function transitCategories() {
  return TRANSIT;
}

/** Category ids to pass to nearby-place search for direct competitors. */
export function directCompetitorIds(businessCategoryId: string | null | undefined) {
  return getAnalysisTemplate(businessCategoryId).direct.map((category) => category.id);
}

export type GuidedPrompt = { id: string; icon: string; label: string; detail: string; prompt: string };

const listFormat = new Intl.ListFormat("en", { style: "long", type: "conjunction" });

export function guidedPrompts(businessCategoryId: string | null | undefined): GuidedPrompt[] {
  const template = getAnalysisTemplate(businessCategoryId);
  const named = withArticle(template.label.toLowerCase());
  const demandLabels = template.demand.map((generator) => generator.label.toLowerCase());
  return [
    {
      id: "competitors",
      icon: "storefront",
      label: "Analyze competitors",
      detail: `Nearby ${template.plural} and similar businesses`,
      prompt: `Who competes with ${named} here? Name the nearby businesses that offer the same thing, and which ones only offer something similar.`,
    },
    {
      id: "accessibility",
      icon: "directions_walk",
      label: "How reachable it is",
      detail: "Walking and driving reach, transit stops",
      prompt: "Can customers realistically reach this location on foot, by car, or by transit? Explain the trip, not a rating.",
    },
    {
      id: "demand",
      icon: "apartment",
      label: "Find demand generators",
      detail: listFormat.format(template.demand.slice(0, 3).map((generator) => generator.label)),
      prompt:
        template.id === "hotel"
          ? "Is there evidence people would stay at a hotel here? Nearby offices, homes, schools, and a count of businesses do not establish hotel demand. Separate hotels from hostels, motels, and resorts, and say when a category may serve a different guest."
          : `What nearby places, such as ${listFormat.format(demandLabels)}, might bring people past ${named}? Say whether that is evidence of demand or only a sign of local activity.`,
    },
    {
      id: "missing",
      icon: "help",
      label: "What is still uncertain",
      detail: "Limits of the available information",
      prompt: "What could not be established about this location, and why does that uncertainty matter for this business?",
    },
    {
      id: "people",
      icon: "groups",
      label: "Who is nearby",
      detail: "Published population and households",
      prompt: `Who lives and works around this site, and does that help ${named}? Use published figures for the neighborhood or city, and do not treat a whole city as people inside a short walk.`,
    },
    {
      id: "outlook",
      icon: "construction",
      label: "What may change nearby",
      detail: "Projects, roads, and new buildings",
      prompt:
        "What construction, roads, transit, or new buildings nearby could change this site over the next few years? Separate projects that are already underway from ones that are only proposed.",
    },
    {
      id: "hazards",
      icon: "flood",
      label: "Check environmental risks",
      detail: "Floods, earthquakes, and storms",
      prompt:
        "What flood, earthquake, landslide, or storm risk applies around this site? Say which area each rating covers, and keep past earthquakes separate from the hazard levels.",
    },
    {
      id: "reach",
      icon: "schedule",
      label: "Who can reach this site",
      detail: "A realistic trip for this business",
      prompt: `Who can realistically reach ${named} here, and how long would that trip take on foot, by car, or by transit?`,
    },
    {
      id: "compare",
      icon: "compare_arrows",
      label: "Compare saved places",
      detail: "Which saved site fits this business better",
      prompt:
        "Compare my saved places for this business. Say which looks more workable and what is actually different. Skip anything that is the same.",
    },
  ];
}

export type SampleQuestion = { id: string; question: string };

/** Owner-facing questions the adviser can answer for the locked site. */
export function sampleQuestions(businessCategoryId: string | null | undefined): SampleQuestion[] {
  const template = getAnalysisTemplate(businessCategoryId);
  const named = withArticle(template.label.toLowerCase());
  return [
    { id: "fit", question: `Does this site fit ${named}?` },
    { id: "competitors", question: `How crowded is this area with other ${template.plural}?` },
    {
      id: "similar",
      question: `Which nearby businesses compete directly with ${named}, and which only offer something similar?`,
    },
    { id: "access", question: `How easy is it for customers to reach ${named} here on foot and by car?` },
    {
      id: "reach",
      question: `Who can realistically reach ${named} here, and how long would that trip take?`,
    },
    { id: "demand", question: `Which nearby places could bring customers to ${named}?` },
    {
      id: "walk",
      question: "Are there offices, homes, schools, or transit stops within a short walk?",
    },
    {
      id: "people",
      question: `Who lives around this site, and does that help ${named}? Use published population and household figures, and say whether they cover a neighborhood, a city, or a larger area.`,
    },
    {
      id: "city-population",
      question: `What is the published population of the city this site sits in, and does that help ${named}? Do not treat the whole city as people inside a short walk.`,
    },
    {
      id: "daytime",
      question: `Who is likely to be nearby during the day, such as workers or students, and who lives here instead? How does that difference matter for ${named}?`,
    },
    {
      id: "income-age",
      question:
        "Are there published figures for age, employment, or income around this site? Explain what they can and cannot say about who might buy.",
    },
    {
      id: "outlook",
      question:
        "What construction, roads, transit, or new buildings nearby could change this site? Keep proposed projects separate from ones already underway.",
    },
    {
      id: "river-flood",
      question: "What river-flood risk applies around this site, and which area does that rating cover?",
    },
    {
      id: "flash-flood",
      question: "What flash-flood risk applies around this site, and which area does that rating cover?",
    },
    {
      id: "coastal-flood",
      question: "What coastal-flood risk applies around this site, and which area does that rating cover?",
    },
    {
      id: "surface-water",
      question: "What surface-water flooding risk applies around this site, and which area does that rating cover?",
    },
    { id: "gaps", question: "What could not be established about this location, and how does that affect the decision?" },
    { id: "saved", question: "What have I already analysed near this site?" },
  ];
}
