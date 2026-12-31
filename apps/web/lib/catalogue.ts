import type { AdminProduct, ShopProduct, ShopStock } from "@fonex/shared";
import { price } from "./format";

export const stockText: Record<ShopStock, string> = {
  in_stock: "In stock",
  pre_order: "Arriving soon",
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

/** The normal price to cross out beside the price of this size, or null when it isn't on offer. */
export const oldPriceOf = (size: Priced["sizes"][number] | null | undefined) =>
  size?.oldPriceCents ? centsText(size.oldPriceCents) : null;

/** Matches "phones" and "keypad-phones", but not "headphones". Phones have RAM and storage. */
export const isPhoneSlug = (slug = "") => /(^|-)phones?$/.test(slug);

/** The switch for one colour and size. */
export const variantOf = (product: ShopProduct, colourId: string, sizeId: string) =>
  product.variants.find((v) => v.colourId === colourId && v.sizeId === sizeId);

/** What the quick "add" button puts in the cart: the cheapest size that is on in this colour. */
export function quickVariant(product: ShopProduct, colourId: string) {
  if (product.priceOnRequest) return null;
  const [size] = product.sizes
    .filter((s) => s.priceCents !== null && variantOf(product, colourId, s.id)?.available)
    .sort((a, b) => a.priceCents! - b.priceCents!);
  return size ? variantOf(product, colourId, size.id)! : null;
}

/** A colour with every size switched off is out of stock, even when the others aren't. */
export const colourStock = (product: ShopProduct, colourId: string): ShopStock =>
  product.variants.some((v) => v.colourId === colourId && v.available)
    ? product.stock
    : "out_of_stock";

/** The colour to open a product on: the first one that can be ordered. */
export const firstColour = (product: ShopProduct) =>
  product.colours.find((c) => colourStock(product, c.id) !== "out_of_stock") ?? product.colours[0];

export const canOrder = (product: ShopProduct) =>
  product.colours.some((c) => quickVariant(product, c.id));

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

/** Typed dollars as whole cents. Unlike a price, a delivery fee can be 0. Empty means no fee. */
export function toFee(value: string) {
  const dollars = parseFloat(value);
  return Number.isNaN(dollars) ? null : Math.round(dollars * 100);
}

export const feeText = (cents: number) => (cents === 0 ? "free" : centsText(cents));

/** Whole cents as typed dollars: "119" or "139.50". */
export function toDollars(cents: number | null) {
  if (cents === null) return "";
  return cents % 100 ? (cents / 100).toFixed(2) : String(cents / 100);
}

/** Whether a shopper can go and see it at this branch today. */
export const isAt = (product: Pick<ShopProduct, "branchIds" | "stock">, branchId: string) =>
  product.stock === "in_stock" && product.branchIds.includes(branchId);
