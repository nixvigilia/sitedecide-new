import { findBusinessCategory, type BusinessCategoryId } from "@/lib/map/categories";
import { mapViewSchema, type MapView } from "@/lib/map/schema";

export function parseChatMapState(value: unknown): MapView | null {
  const parsed = mapViewSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

export function parseChatBusinessCategory(value: string | null | undefined): BusinessCategoryId | null {
  return findBusinessCategory(value)?.id ?? null;
}
