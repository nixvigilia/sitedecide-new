import { parseOperatingModel, type OperatingModel } from "@/lib/assessment/operating-model";
import { resolveBusinessCategoryId, type BusinessCategoryId } from "@/lib/map/categories";
import { mapViewSchema, type MapView } from "@/lib/map/schema";

export function parseChatMapState(value: unknown): MapView | null {
  const parsed = mapViewSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

export function parseChatBusinessCategory(value: string | null | undefined): BusinessCategoryId | null {
  return resolveBusinessCategoryId(value);
}

export function parseChatOperatingModel(value: unknown): OperatingModel | null {
  return parseOperatingModel(value);
}
