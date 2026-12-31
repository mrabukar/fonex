import { z } from "zod";
import type { ShopBranch } from "./branch.schema";
import { paginationQuerySchema } from "./pagination.schema";

export const productTierValues = ["flagship", "mid_range"] as const;

const cents = z.number().int("Use whole cents").positive("Price must be above zero").max(100_000_000);

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullish()
    .transform((value) => value || null);

export const MAX_PHOTOS = 8;

/** Hex colours and CSS gradients. No ":" or "/", so nothing can load from another site. */
const background = z
  .string()
  .trim()
  .min(1, "Choose a colour")
  .max(200)
  .regex(/^[\w\s#(),.%-]+$/, "Use a hex colour or a CSS gradient");

export const catalogueColourSchema = z.object({
  /** Set for a colour that is already saved, so its switches are kept. */
  id: z.string().min(1).optional(),
  name: z.string().trim().min(1, "Colour name is required").max(60),
  swatch: background,
  tile: background.nullish().transform((value) => value ?? null),
  /** Addresses of uploaded photos. The first one is the main photo. */
  images: z
    .array(z.string().min(1).max(500))
    .max(MAX_PHOTOS, `Use up to ${MAX_PHOTOS} photos for each colour`)
    .refine((urls) => new Set(urls).size === urls.length, "This photo is listed twice")
    .default([]),
});

export const catalogueSizeSchema = z
  .object({
    /** Set for a size that is already saved, so its switches are kept. */
    id: z.string().min(1).optional(),
    label: z.string().trim().max(60).default(""),
    priceCents: cents.nullish().transform((value) => value ?? null),
    oldPriceCents: cents.nullish().transform((value) => value ?? null),
    /** What the team pays for one. Leave out to keep it as it is; null takes it away. */
    costCents: cents.nullish(),
  })
  .refine((s) => s.oldPriceCents === null || (s.priceCents !== null && s.oldPriceCents > s.priceCents), {
    message: "The old price must be higher than the price",
    path: ["oldPriceCents"],
  });

/** Why a product can't be shown in the shop yet, or null when it can. */
export function whyNotShowable(product: {
  priceOnRequest: boolean;
  colours: { images: unknown[] }[];
  sizes: { priceCents: number | null }[];
}): string | null {
  if (product.colours.length === 0) return "Add at least one colour before showing this product";
  if (product.colours.every((c) => c.images.length === 0))
    return "Add at least one photo before showing this product";
  if (product.sizes.length === 0) return "Add at least one version before showing this product";
  if (!product.priceOnRequest && product.sizes.some((s) => s.priceCents === null))
    return "Add a price to every version, or mark the product as price on request";
  return null;
}

const sameText = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

function repeated(values: string[]) {
  return values.findIndex((value, i) => values.slice(0, i).some((other) => sameText(value, other)));
}

export const catalogueProductSchema = z
  .object({
    name: z.string().trim().min(1, "Name is required").max(120),
    categoryId: z.string().min(1, "Category is required"),
    brandId: z.string().min(1).nullish().transform((value) => value ?? null),
    code: optionalText(60),
    summary: optionalText(160),
    description: optionalText(5000),
    warranty: optionalText(120),
    tag: optionalText(40),
    tier: z.enum(productTierValues).nullish().transform((value) => value ?? null),
    specs: z
      .array(
        z.object({
          label: z.string().trim().min(1, "Name this specification").max(60),
          value: z.string().trim().max(300).default(""),
        }),
      )
      .max(40)
      .default([]),
    screenInches: z.number().positive().max(100).nullish().transform((value) => value ?? null),
    batteryMah: z.number().int().positive().max(1_000_000).nullish().transform((value) => value ?? null),
    priceOnRequest: z.boolean().default(false),
    preOrder: z.boolean().default(false),
    visible: z.boolean().default(false),
    /** The branches that have it. Leave out to keep them as they are. */
    branchIds: z
      .array(z.string().min(1))
      .max(200)
      .transform((ids) => [...new Set(ids)])
      .optional(),
    colours: z.array(catalogueColourSchema).max(20).default([]),
    sizes: z.array(catalogueSizeSchema).max(20).default([]),
    /** Colour and size pairs that are switched off. Leave out to keep the switches as they are. */
    unavailable: z.array(z.object({ colour: z.string().trim(), size: z.string().trim() })).optional(),
  })
  .superRefine((product, ctx) => {
    const fail = (message: string, path: (string | number)[]) =>
      ctx.addIssue({ code: "custom", message, path });

    const colour = repeated(product.colours.map((c) => c.name));
    if (colour !== -1) fail("This colour is listed twice", ["colours", colour, "name"]);

    const size = repeated(product.sizes.map((s) => s.label));
    if (size !== -1) fail("This version is listed twice", ["sizes", size, "label"]);

    if (product.sizes.length > 1)
      product.sizes.forEach((s, i) => {
        if (!s.label) fail("Name every version when there is more than one", ["sizes", i, "label"]);
      });

    product.unavailable?.forEach((pair, i) => {
      const known =
        product.colours.some((c) => c.name === pair.colour) &&
        product.sizes.some((s) => s.label === pair.size);
      if (!known) fail("This colour and version isn't on the product", ["unavailable", i]);
    });

    const problem = product.visible ? whyNotShowable(product) : null;
    if (problem) fail(problem, ["visible"]);
  });

export const productVisibilitySchema = z.object({ visible: z.boolean() });

export const productAvailabilitySchema = z.object({
  available: z.boolean(),
  /** Leave out to switch every colour and size of the product. */
  variantIds: z.array(z.string().min(1)).min(1).optional(),
});

export const productCategorySchema = z.object({
  categoryId: z.string().min(1, "Category is required"),
});

export const productPriceSchema = z.object({
  sizeId: z.string().min(1),
  /** null takes the price away. */
  priceCents: cents.nullable(),
});

export const adminProductsQuerySchema = paginationQuerySchema.extend({
  categoryId: z.string().trim().optional(),
  brandId: z.string().trim().optional(),
  visible: z
    .enum(["true", "false"])
    .transform((value) => value === "true")
    .optional(),
});

export type CatalogueProductInput = z.infer<typeof catalogueProductSchema>;
export type ProductAvailabilityInput = z.infer<typeof productAvailabilitySchema>;
export type ProductPriceInput = z.infer<typeof productPriceSchema>;
export type AdminProductsQuery = z.infer<typeof adminProductsQuerySchema>;
export type ProductSpec = { label: string; value: string };
export type ShopStock = "in_stock" | "pre_order" | "out_of_stock";

type CatalogueOptions = {
  colours: { id: string; name: string; swatch: string; tile: string | null; images: string[] }[];
  sizes: { id: string; label: string; priceCents: number | null; oldPriceCents: number | null }[];
  variants: { id: string; colourId: string; sizeId: string; available: boolean }[];
};

export type ShopProduct = CatalogueOptions & {
  id: string;
  slug: string;
  name: string;
  summary: string | null;
  category: { slug: string; name: string };
  brand: { slug: string; name: string } | null;
  tier: (typeof productTierValues)[number] | null;
  tag: string | null;
  screenInches: number | null;
  batteryMah: number | null;
  specs: ProductSpec[];
  priceOnRequest: boolean;
  isOffer: boolean;
  stock: ShopStock;
  /** The branches that have it. Shoppers only get the ones that are on. */
  branchIds: string[];
  createdAt: Date | string;
};

type ProductDetails = ShopProduct & {
  description: string | null;
  warranty: string | null;
};

export type ShopProductDetails = ProductDetails & {
  /** Where shoppers can find it. Only branches that are on. */
  branches: ShopBranch[];
};

export type AdminProduct = Omit<ProductDetails, "sizes"> & {
  /** Only the team sees what a version costs. */
  sizes: (CatalogueOptions["sizes"][number] & { costCents: number | null })[];
  code: string | null;
  categoryId: string;
  brandId: string | null;
  preOrder: boolean;
  visible: boolean;
  updatedAt: Date | string;
};
