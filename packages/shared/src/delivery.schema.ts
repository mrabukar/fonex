import { z } from "zod";

const placeName = z
  .string()
  .trim()
  .min(1, "Add a name first")
  .max(60, "Use 60 characters or fewer");

/** A new region or district. It starts switched off. */
export const deliveryPlaceSchema = z.object({ name: placeName });

/** Leave a field out to keep it as it is. */
export const deliveryChangeSchema = z
  .object({
    name: placeName.optional(),
    /** US cents. 0 is free delivery. null takes the fee away. */
    feeCents: z
      .number()
      .int("Use whole cents")
      .min(0, "A fee can't be below zero")
      .max(1_000_000, "This fee is too high")
      .nullable()
      .optional(),
    /** On a region, this switches all its districts. */
    active: z.boolean().optional(),
  })
  .refine((change) => Object.values(change).some((value) => value !== undefined), {
    message: "Nothing to change",
  });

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
