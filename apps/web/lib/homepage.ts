import type { BannerItem, BannerTheme, HomeSection, ShopProduct } from "@fonex/shared";
import { canOrder, colourStock, firstColour } from "./catalogue";

export const bannerThemes: Record<
  BannerTheme,
  {
    name: string;
    background: string;
    text: string;
    orbit: string;
    button: string;
    buttonText: string;
  }
> = {
  navy: {
    name: "Navy",
    background: "#12144F",
    text: "#ffffff",
    orbit: "#F5A623",
    button: "#F5A623",
    buttonText: "#0B1226",
  },
  green: {
    name: "Deep green",
    background: "#0B2F2E",
    text: "#ffffff",
    orbit: "#9CC9B4",
    button: "#F5A623",
    buttonText: "#0B1226",
  },
  amber: {
    name: "Amber",
    background: "#F5A623",
    text: "#0B1226",
    orbit: "#12144F",
    button: "#12144F",
    buttonText: "#ffffff",
  },
  ink: {
    name: "Ink",
    background: "#0B1226",
    text: "#ffffff",
    orbit: "#F5A623",
    button: "#F5A623",
    buttonText: "#0B1226",
  },
};

/** The backgrounds of a banner that fills itself, and of the first three products staff add. */
export const themeOrder: BannerTheme[] = ["navy", "green", "amber"];

export const homeSections: Record<HomeSection, string> = {
  categories: "Shop by category",
  featured: "Featured products",
  arrivals: "New arrivals",
  offers: "Offers",
  branches: "Find Fonex near you",
  brands: "Shop by brand",
};

export type BannerSlide = {
  product: ShopProduct;
  photo: string;
  line: string | null;
  theme: BannerTheme;
};

const colourOn = (product: ShopProduct, colourId: string) =>
  colourStock(product, colourId) !== "out_of_stock";

/** A product with every switch off leaves the banner and the featured row until it is back. */
export const canFeature = (product: ShopProduct) =>
  product.colours.some((c) => colourOn(product, c.id));

/** The chosen colour's photo, or another colour's when that one is gone or switched off. */
export const bannerPhoto = (product: ShopProduct, colourId: string | null) =>
  (
    product.colours.find((c) => c.id === colourId && colourOn(product, c.id)) ??
    firstColour(product)
  ).images[0];

/** What the banner shows: the products staff chose, or the newest phones when none can show. */
export function bannerSlides(
  chosen: Omit<BannerItem, "from" | "until">[],
  products: ShopProduct[],
): BannerSlide[] {
  const slides = chosen.flatMap(({ productId, colourId, line, theme }) => {
    const product = products.find((p) => p.id === productId);
    if (!product || !canFeature(product)) return [];
    return [
      { product, photo: bannerPhoto(product, colourId), line: line ?? product.summary, theme },
    ];
  });
  if (slides.length) return slides;
  return products
    .filter((p) => p.category.slug === "phones" && canOrder(p))
    .slice(0, themeOrder.length)
    .map((product, i) => ({
      product,
      photo: bannerPhoto(product, null),
      line: product.summary,
      theme: themeOrder[i],
    }));
}

const ROW = 4;

/** The rows that fill themselves. The list must have the newest product first. */
export const newArrivals = <T extends ShopProduct>(products: T[]) => products.slice(0, ROW);
export const onOffer = <T extends ShopProduct>(products: T[]) =>
  products.filter((p) => p.isOffer && canOrder(p)).slice(0, ROW);
