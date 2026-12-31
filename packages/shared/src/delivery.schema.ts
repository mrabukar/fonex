import { z } from "zod";

const placeName = z
  .string()
  .trim()
  .min(1, "Add a name first")
  .max(60, "Use 60 characters or fewer");

/** US cents. 0 is free delivery. */
const fee = z
  .number()
  .int("Use whole cents")
  .min(0, "A fee can't be below zero")
  .max(1_000_000, "This fee is too high");

/** A new region or district. It starts switched off. */
export const deliveryPlaceSchema = z.object({ name: placeName });

/** Leave a field out to keep it as it is. */
export const deliveryChangeSchema = z
  .object({
    name: placeName.optional(),
    /** null takes the fee away. */
    feeCents: fee.nullable().optional(),
    /** On a region, this switches all its districts. */
    active: z.boolean().optional(),
  })
  .refine((change) => Object.values(change).some((value) => value !== undefined), {
    message: "Nothing to change",
  });

/** Fees for many districts, saved together. Each of these districts is switched on. */
export const deliveryPricesSchema = z.object({
  prices: z
    .array(z.object({ id: z.string().min(1).max(100), feeCents: fee }))
    .min(1, "Nothing to change")
    .max(1000)
    .refine((prices) => new Set(prices.map((p) => p.id)).size === prices.length, {
      message: "Each district can only be there once",
    }),
});

export type DeliveryPrices = z.infer<typeof deliveryPricesSchema>;

export type DeliveryChange = z.infer<typeof deliveryChangeSchema>;

export type AdminDeliveryRegion = {
  id: string;
  name: string;
  /** Used by every district without its own fee. */
  feeCents: number | null;
  districts: { id: string; name: string; feeCents: number | null; active: boolean }[];
};

/** Where shoppers can have an order delivered, with the fee they pay. */
export type DeliveryRegion = {
  id: string;
  name: string;
  districts: { id: string; name: string; feeCents: number }[];
};
