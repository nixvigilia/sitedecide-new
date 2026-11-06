import {
  MAPBOX_CATEGORY_IDS,
  type MapboxCategoryId,
} from "@/lib/map/mapbox-category-ids";

export { MAPBOX_CATEGORY_IDS, type MapboxCategoryId } from "@/lib/map/mapbox-category-ids";

/**
 * Mapbox Search Box category ids used for competitor scans
 * (`/search/searchbox/v1/category/{canonical_id}`).
 */
export type BusinessCategoryId = MapboxCategoryId;

/** Legacy picker ids still stored on older chats — mapped to canonical Mapbox ids. */
const LEGACY_CATEGORY_ALIASES: Record<string, MapboxCategoryId> = {
  convenience: "convenience_store",
  hardware: "hardware_store",
  beauty_salon: "salon",
  hair_salon: "hairdresser",
  gym: "fitness_center",
  bookstore: "book_store",
  electronics: "electronics_shop",
  parking: "parking_lot",
  veterinary: "veterinarian",
};

const CATEGORY_LABEL_OVERRIDES: Partial<Record<MapboxCategoryId, string>> = {
  cafe: "Café",
  it: "IT services",
  atm: "ATM",
  nongovernmental_organization: "Non-governmental organization",
  apartment_or_condo: "Apartment or condo",
  doctors_office: "Doctor's office",
  carribean_restaurant: "Caribbean restaurant",
  barbeque_restaurant: "Barbecue restaurant",
  copyshop: "Copy shop",
  tattoo_parlour: "Tattoo parlor",
  medical_clinic: "Medical clinic",
};

const mapboxIdSet = new Set<string>(MAPBOX_CATEGORY_IDS);

export function isMapboxCategoryId(id: string): id is MapboxCategoryId {
  return mapboxIdSet.has(id);
}

export function resolveBusinessCategoryId(id: string | null | undefined): MapboxCategoryId | null {
  if (!id) return null;
  const canonical = LEGACY_CATEGORY_ALIASES[id] ?? id;
  return isMapboxCategoryId(canonical) ? canonical : null;
}

export function formatMapboxCategoryLabel(id: string): string {
  const resolved = resolveBusinessCategoryId(id) ?? id;
  const override = isMapboxCategoryId(resolved) ? CATEGORY_LABEL_OVERRIDES[resolved] : undefined;
  if (override) return override;
  return resolved
    .split("_")
    .map((part) => {
      if (part === "and") return "and";
      if (part === "or") return "or";
      if (part.length <= 3 && part !== "pub") return part.toUpperCase();
      return part.charAt(0).toUpperCase() + part.slice(1);
    })
    .join(" ");
}

export type BusinessCategory = { id: MapboxCategoryId; label: string };

export const BUSINESS_CATEGORIES: BusinessCategory[] = MAPBOX_CATEGORY_IDS.map((id) => ({
  id,
  label: formatMapboxCategoryLabel(id),
})).sort((a, b) => a.label.localeCompare(b.label, "en"));

const categoryById = new Map<MapboxCategoryId, BusinessCategory>(
  BUSINESS_CATEGORIES.map((category) => [category.id, category]),
);

export function findBusinessCategory(id: string | null | undefined): BusinessCategory | null {
  const resolved = resolveBusinessCategoryId(id);
  if (!resolved) return null;
  return categoryById.get(resolved) ?? { id: resolved, label: formatMapboxCategoryLabel(resolved) };
}

const searchIndex = BUSINESS_CATEGORIES.map((category) => ({
  category,
  haystack: `${category.label} ${category.id}`.toLowerCase(),
}));

/** Filter Mapbox business categories for the site-setup combobox. */
export function searchBusinessCategories(query: string, limit = 40): BusinessCategory[] {
  const trimmed = query.trim().toLowerCase();
  if (!trimmed) return BUSINESS_CATEGORIES.slice(0, limit);
  const matches: BusinessCategory[] = [];
  for (const entry of searchIndex) {
    if (entry.haystack.includes(trimmed)) {
      matches.push(entry.category);
      if (matches.length >= limit) break;
    }
  }
  return matches;
}
