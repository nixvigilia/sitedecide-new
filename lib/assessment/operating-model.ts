import { z } from "zod";

export const purchaseChannelSchema = z.enum(["walk_in", "delivery", "online", "mixed"]);
export const promotionChannelSchema = z.enum(["local", "online", "both", "undecided"]);

export const operatingModelSchema = z.object({
  purchase: purchaseChannelSchema,
  promotion: promotionChannelSchema,
});

export type PurchaseChannel = z.infer<typeof purchaseChannelSchema>;
export type PromotionChannel = z.infer<typeof promotionChannelSchema>;
export type OperatingModel = z.infer<typeof operatingModelSchema>;

export const PURCHASE_OPTIONS: { id: PurchaseChannel; label: string }[] = [
  { id: "walk_in", label: "Primarily walk-in customers" },
  { id: "delivery", label: "Primarily delivery or service orders" },
  { id: "online", label: "Primarily online orders" },
  { id: "mixed", label: "A combination of these" },
];

export const PROMOTION_OPTIONS: { id: PromotionChannel; label: string }[] = [
  { id: "local", label: "Local visibility and word of mouth" },
  { id: "online", label: "Online marketing and social media" },
  { id: "both", label: "Both local and online marketing" },
  { id: "undecided", label: "I haven't decided yet" },
];

export function parseOperatingModel(value: unknown): OperatingModel | null {
  const parsed = operatingModelSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

export function purchaseLabel(purchase: PurchaseChannel) {
  return PURCHASE_OPTIONS.find((option) => option.id === purchase)?.label ?? purchase;
}

export function promotionLabel(promotion: PromotionChannel) {
  return PROMOTION_OPTIONS.find((option) => option.id === promotion)?.label ?? promotion;
}

/** How this operating model should change a location reading. */
export function operatingModelNote(model: OperatingModel | null) {
  if (!model) return "How customers will buy and be found was not stated. Do not assume the business depends on foot traffic.";
  const purchase =
    model.purchase === "walk_in"
      ? "Customers are expected to come in person. Walking reach, visibility, and nearby generators matter."
      : model.purchase === "delivery"
        ? "Customers are expected to order for delivery or a visit to them. A driving or riding area matters more than a short walk. A tight walking area is not by itself a reason to reject the site."
        : model.purchase === "online"
          ? "Customers are expected to order online and receive goods by shipping or pickup arranged remotely. Walking reach and foot traffic are not the demand test. Shipping access, suppliers, and operating cost matter more."
          : "Customers may walk in, order delivery, or buy online. Explain which channel each finding supports.";
  const promotion =
    model.promotion === "local"
      ? "The owner plans to be found through local visibility and word of mouth."
      : model.promotion === "online"
        ? "The owner plans to be found through online marketing. National or platform popularity is not proof of paying customers at this pin."
        : model.promotion === "both"
          ? "The owner plans to be found both locally and online. Keep those channels separate."
          : "The owner has not decided how customers will find the business.";
  return `${purchase} ${promotion}`;
}
