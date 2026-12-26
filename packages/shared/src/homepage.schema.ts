import { z } from "zod";

export const MAX_BANNER = 3;
export const MAX_FEATURED = 8;
export const DEFAULT_HEADLINE = "The right device, the right price.";

export const homeSectionValues = [
  "categories",
  "featured",
  "arrivals",
  "offers",
  "branches",
  "brands",
] as const;
export const bannerThemeValues = ["navy", "green", "amber", "ink"] as const;

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Use ${max} characters or fewer`)
    .nullish()
    .transform((value) => value || null);

const optionalDate = z.iso
  .date("Use a real date")
  .nullish()
  .transform((value) => value ?? null);

const unique = (values: string[]) => new Set(values).size === values.length;

export const bannerItemSchema = z
  .object({
    productId: z.string().min(1),
    /** The colour whose photo is shown. Empty means the first one that can be ordered. */
    colourId: z.string().min(1).nullish().transform((value) => value ?? null),
    /** Empty means the product's own short line. */
    line: optionalText(160),
    theme: z.enum(bannerThemeValues),
    /** First and last day it shows, in Mogadishu time. */
    from: optionalDate,
    until: optionalDate,
  })
  .refine((item) => !item.from || !item.until || item.from <= item.until, {
    message: "The end date is before the start date",
    path: ["until"],
  });

/** Everything staff can change about the homepage, saved in one go. */
export const homepageSchema = z.object({
  /** Empty means the standard headline. */
  headline: optionalText(90),
  hidden: z.array(z.enum(homeSectionValues)).refine(unique, "A section is listed twice"),
  banner: z
    .array(bannerItemSchema)
    .max(MAX_BANNER, `Choose up to ${MAX_BANNER} products for the banner`)
    .refine((items) => unique(items.map((i) => i.productId)), "A product is in the banner twice"),
  featured: z
    .array(z.string().min(1))
    .max(MAX_FEATURED, `Choose up to ${MAX_FEATURED} featured products`)
    .refine(unique, "A product is featured twice"),
});

export type HomeSection = (typeof homeSectionValues)[number];
export type BannerTheme = (typeof bannerThemeValues)[number];
export type BannerItem = z.infer<typeof bannerItemSchema>;
export type Homepage = z.infer<typeof homepageSchema>;

/** What shoppers get: only visible products, and only banner items whose dates include today. */
export type ShopHomepage = Omit<Homepage, "banner"> & {
  banner: Omit<BannerItem, "from" | "until">[];
};
