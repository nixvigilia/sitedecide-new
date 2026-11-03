/**
 * Mapbox Search Box category ids used for competitor scans
 * (`/search/searchbox/v1/category/{canonical_id}`).
 */
export const BUSINESS_CATEGORIES = [
  { id: "cafe", label: "Café" },
  { id: "coffee", label: "Coffee shop" },
  { id: "restaurant", label: "Restaurant" },
  { id: "bakery", label: "Bakery" },
  { id: "bar", label: "Bar" },
  { id: "grocery", label: "Grocery" },
  { id: "supermarket", label: "Supermarket" },
  { id: "convenience", label: "Convenience store" },
  { id: "pharmacy", label: "Pharmacy" },
  { id: "gym", label: "Gym" },
  { id: "beauty_salon", label: "Beauty salon" },
  { id: "hair_salon", label: "Hair salon" },
  { id: "dentist", label: "Dentist" },
  { id: "hospital", label: "Clinic / hospital" },
  { id: "veterinary", label: "Veterinary" },
  { id: "laundry", label: "Laundry shop" },
  { id: "hotel", label: "Hotel" },
  { id: "clothing", label: "Clothing store" },
  { id: "bookstore", label: "Bookstore" },
  { id: "florist", label: "Florist" },
  { id: "hardware", label: "Hardware store" },
  { id: "electronics", label: "Electronics" },
  { id: "school", label: "School" },
  { id: "bank", label: "Bank" },
  { id: "parking", label: "Parking" },
] as const;

export type BusinessCategoryId = (typeof BUSINESS_CATEGORIES)[number]["id"];

const categoryById = new Map<string, (typeof BUSINESS_CATEGORIES)[number]>(
  BUSINESS_CATEGORIES.map((category) => [category.id, category]),
);

export function findBusinessCategory(id: string | null | undefined) {
  if (!id) return null;
  return categoryById.get(id) ?? null;
}
