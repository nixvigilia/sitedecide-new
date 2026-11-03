import type { DimensionId } from "@/lib/assessment/schema";
import { findBusinessCategory } from "@/lib/map/categories";
import type { IsochroneProfile } from "@/lib/map/schema";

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
};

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
    travelWeights: { walking: 0.5, driving: 0.5 },
    relevance: { market: "core", competition: "core", accessibility: "core", people: "core", amenities: "core" },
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
    travelWeights: { walking: 0.7, driving: 0.3 },
    relevance: { market: "core", competition: "core", accessibility: "supporting", people: "core", amenities: "core" },
  },
];

/** Business types that share a template. */
const TEMPLATE_ALIASES: Record<string, string> = { coffee: "cafe" };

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
  const kind = template.label.toLowerCase();
  const demandLabels = template.demand.map((generator) => generator.label.toLowerCase());
  return [
    {
      id: "competitors",
      icon: "storefront",
      label: "Analyze competitors",
      detail: `Nearby ${template.plural} and similar businesses`,
      prompt: `Run the site assessment and walk me through the competition for a ${kind}: direct competitors, similar businesses, and how crowded this area is.`,
    },
    {
      id: "accessibility",
      icon: "directions_walk",
      label: "Check accessibility",
      detail: "Walking and driving reach, transit stops",
      prompt: "Run the site assessment and explain how easy this site is to reach on foot and by car, including nearby transit stops.",
    },
    {
      id: "demand",
      icon: "apartment",
      label: "Find demand generators",
      detail: listFormat.format(template.demand.slice(0, 3).map((generator) => generator.label)),
      prompt: `Run the site assessment and tell me which nearby places could bring customers to a ${kind}, such as ${listFormat.format(demandLabels)}.`,
    },
    {
      id: "missing",
      icon: "help",
      label: "What is still missing",
      detail: "Gaps to check before committing",
      prompt: "Run the site assessment and tell me what we still cannot measure for this site and what I should check in person before committing.",
    },
  ];
}
