import { z } from "zod";

/** Categories and brands: a name and a place in the shop's list. */
export const shopListItemSchema = z.object({
  name: z.string().trim().min(1, "Add a name first").max(60, "Use 60 characters or fewer"),
});

/** A category also has a photo, and a colour behind it. What is left out stays as it is. */
export const categoryItemSchema = shopListItemSchema.extend({
  imageUrl: z.url().optional(),
  tile: z
    .string()
    .regex(/^#[\da-f]{6}$/i, "Choose a colour")
    .optional(),
});

export type CategoryItemInput = z.infer<typeof categoryItemSchema>;

export const shopListOrderSchema = z.object({
  /** Every id, in the order shoppers should see them. */
  ids: z.array(z.string().min(1)).min(1),
});

/** Where the products go when their category or brand is deleted. */
export const shopListRemoveSchema = z.object({
  /** Another one's id. Brands also take "none", because a product can do without a brand. */
  moveTo: z.string().min(1).optional(),
});

export type ShopListItem = {
  id: string;
  name: string;
  slug: string;
  productCount: number;
  /** Categories only. */
  imageUrl?: string | null;
  tile?: string | null;
};
