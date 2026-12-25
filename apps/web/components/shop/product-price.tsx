import { price } from "@/lib/format";
import { lowestPrice } from "@/lib/mock/stores";
import type { Product } from "@/lib/mock/types";

export function productPrice(product: Product) {
  const lowest = lowestPrice(product);
  if (lowest === null) return "Price on request";
  const prices = new Set(product.sizes.map((s) => s.price).filter((p) => p !== null));
  return prices.size > 1 ? `From ${price(lowest)}` : price(lowest);
}
