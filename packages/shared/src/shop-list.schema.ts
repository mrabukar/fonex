import { z } from "zod";

/** Categories and brands: a name and a place in the shop's list. */
export const shopListItemSchema = z.object({
  name: z.string().trim().min(1, "Add a name first").max(60, "Use 60 characters or fewer"),
});

export const shopListOrderSchema = z.object({
  /** Every id, in the order shoppers should see them. */
  ids: z.array(z.string().min(1)).min(1),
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
