import type { AdminProduct, ShopStock } from "@fonex/shared";
import { price } from "./format";

export const stockText: Record<ShopStock, string> = {
  in_stock: "In stock",
  pre_order: "Pre-order",
  out_of_stock: "Out of stock",
};

export const centsText = (cents: number) => price(cents / 100);

type Priced = {
  priceOnRequest: boolean;
  sizes: { priceCents: number | null; oldPriceCents: number | null }[];
};

/** The size with the lowest price, or null when nothing has a price yet. */
export function cheapest(product: Priced) {
  return product.sizes.reduce<Priced["sizes"][number] | null>(
    (best, size) =>
      size.priceCents !== null && (!best || size.priceCents < best.priceCents!) ? size : best,
    null,
  );
}

/** "$119", "From $119", "Price on request" or "No price yet". */
export function priceText(product: Priced) {
  if (product.priceOnRequest) return "Price on request";
  const best = cheapest(product);
  if (!best) return "No price yet";
  const prices = new Set(product.sizes.map((s) => s.priceCents).filter((c) => c !== null));
  return `${prices.size > 1 ? "From " : ""}${centsText(best.priceCents!)}`;
}

/** "All on", "All off" or "3 of 8 on". */
export function switchesText({ variants }: Pick<AdminProduct, "variants">) {
  const on = variants.filter((v) => v.available).length;
  if (!variants.length) return "Add a colour";
  if (on === 0) return "All off";
  return on === variants.length ? "All on" : `${on} of ${variants.length} on`;
}

/** Keeps digits and one dot, so a price can be typed freely. */
export function cleanPrice(value: string) {
  const [whole, ...rest] = value.replace(/[^\d.]/g, "").split(".");
  return rest.length ? `${whole}.${rest.join("").slice(0, 2)}` : whole;
}

/** Typed dollars as whole cents, or null when it isn't a price. */
export function toCents(value: string) {
  const cents = Math.round(parseFloat(value) * 100);
  return cents > 0 ? cents : null;
}

/** Whole cents as typed dollars: "119" or "139.50". */
export function toDollars(cents: number | null) {
  if (cents === null) return "";
  return cents % 100 ? (cents / 100).toFixed(2) : String(cents / 100);
}
