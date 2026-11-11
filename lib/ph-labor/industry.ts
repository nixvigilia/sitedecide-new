import { resolveBusinessCategoryId } from "@/lib/map/categories";

/** PSA major industry keys produced by {@link industryKeyFromLabel}. */
export const PH_INDUSTRY_KEYS = {
  food: "accommodation-and-food-service-activities",
  retail: "wholesale-and-retail-trade-repair-of-motor-vehicles-and-motorcycles",
  health: "human-health-and-social-work-activities-except-public-health-activities",
  education: "education-except-public-education",
  finance: "financial-and-insurance-activities",
  realEstate: "real-estate-activities",
  transport: "transportation-and-storage",
} as const;

const FOOD = new Set([
  "cafe",
  "coffee",
  "coffee_shop",
  "restaurant",
  "fast_food",
  "bakery",
  "bar",
  "food",
  "food_and_drink",
  "lodging",
  "hotel",
  "dessert_shop",
  "pub",
  "wine_bar",
  "hostel",
  "motel",
  "resort",
]);

const RETAIL = new Set([
  "grocery",
  "supermarket",
  "convenience_store",
  "clothing_store",
  "clothing",
  "shopping",
  "shopping_mall",
  "market",
  "wholesale_store",
  "hardware_store",
  "electronics_shop",
  "beauty_store",
  "book_store",
  "furniture_store",
  "phone_store",
]);

const HEALTH = new Set([
  "pharmacy",
  "medical_clinic",
  "medical_practice",
  "hospital",
  "hospital_unit",
  "dentist",
  "doctors_office",
  "health_services",
]);

const EDUCATION = new Set(["education", "school", "elementary_school", "kindergarten", "college", "university"]);

const FINANCE = new Set(["bank", "atm", "financial_services"]);

const REAL_ESTATE = new Set(["real_estate_agent", "real_estate"]);

const TRANSPORT = new Set(["transportation", "shipping_store", "gas_station"]);

/** National OWS industry for a business category. Unmapped categories return null. */
export function industryKeyForBusiness(categoryId: string | null | undefined): string | null {
  const id = resolveBusinessCategoryId(categoryId);
  if (!id) return null;
  if (FOOD.has(id) || id.endsWith("_restaurant") || id.includes("coffee")) return PH_INDUSTRY_KEYS.food;
  if (RETAIL.has(id) || id.endsWith("_store")) return PH_INDUSTRY_KEYS.retail;
  if (HEALTH.has(id)) return PH_INDUSTRY_KEYS.health;
  if (EDUCATION.has(id)) return PH_INDUSTRY_KEYS.education;
  if (FINANCE.has(id)) return PH_INDUSTRY_KEYS.finance;
  if (REAL_ESTATE.has(id)) return PH_INDUSTRY_KEYS.realEstate;
  if (TRANSPORT.has(id)) return PH_INDUSTRY_KEYS.transport;
  return null;
}
