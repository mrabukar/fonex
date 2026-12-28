import { MAX_QUANTITY, type ShopProduct } from "@fonex/shared";
import { useShop } from "@/components/shop/shop-data";
import { createStore } from "./mock/create-store";

export const FALLBACK_TILE = "#F4F6FB";

/** Only the choice is kept on the device. Names, photos and prices always come from the shop. */
export type CartLine = { variantId: string; quantity: number };

const cart = createStore<CartLine[]>("shop-cart", []);
const wishlist = createStore<string[]>("shop-wishlist", []);

export const useCart = cart.use;
export const clearCart = () => cart.set([]);

/** How many of this exact colour and size are in the cart. */
export const useInCart = (variantId: string | undefined) =>
  cart.use().find((l) => l.variantId === variantId)?.quantity ?? 0;

/** Adds as many as fit and returns how many that was. */
export function addToCart(variantId: string, quantity: number) {
  const inCart = cart.get().find((l) => l.variantId === variantId)?.quantity ?? 0;
  const added = Math.min(quantity, MAX_QUANTITY - inCart);
  if (added < 1) return 0;
  cart.set((lines) =>
    inCart
      ? lines.map((l) => (l.variantId === variantId ? { ...l, quantity: inCart + added } : l))
      : [...lines, { variantId, quantity: added }],
  );
  return added;
}

export function setCartQuantity(variantId: string, quantity: number) {
  const next = Math.max(1, Math.min(quantity, MAX_QUANTITY));
  cart.set((lines) => lines.map((l) => (l.variantId === variantId ? { ...l, quantity: next } : l)));
}

export function removeFromCart(variantIds: string[]) {
  cart.set((lines) => lines.filter((l) => !variantIds.includes(l.variantId)));
}

export function restoreCartLine(line: CartLine, index: number) {
  cart.set((lines) =>
    lines.some((l) => l.variantId === line.variantId)
      ? lines
      : [...lines.slice(0, index), line, ...lines.slice(index)],
  );
}

function findVariant(products: ShopProduct[], variantId: string) {
  for (const product of products) {
    const variant = product.variants.find((v) => v.id === variantId);
    const colour = product.colours.find((c) => c.id === variant?.colourId);
    const size = product.sizes.find((s) => s.id === variant?.sizeId);
    if (variant && colour && size) return { product, variant, colour, size };
  }
  return null;
}

/** The cart with today's prices. Anything that can't be ordered any more is in `gone` instead. */
export function useCartItems() {
  const lines = cart.use();
  const { products, failed } = useShop();
  const items = lines.flatMap(({ variantId, quantity }) => {
    const found = findVariant(products, variantId);
    if (!found || !found.variant.available || found.size.priceCents === null) return [];
    const { product, colour } = found;
    const size = { ...found.size, priceCents: found.size.priceCents };
    return [
      {
        key: variantId,
        product,
        productId: product.id,
        name: product.name,
        colour: colour.name,
        size: size.label,
        quantity,
        unitCents: size.priceCents,
        unitPrice: size.priceCents / 100,
        image: colour.images[0],
        tile: colour.tile ?? FALLBACK_TILE,
      },
    ];
  });
  const gone = failed
    ? []
    : lines
        .filter((l) => !items.some((i) => i.key === l.variantId))
        .map((l) => ({
          variantId: l.variantId,
          name: findVariant(products, l.variantId)?.product.name ?? null,
        }));
  return { items, gone };
}

/* Wishlist */

/** Saved products that are still in the shop, newest first. */
export function useWishlist() {
  const ids = wishlist.use();
  return useShop().products.filter((p) => ids.includes(p.id));
}

export const useIsSaved = (productId: string) => wishlist.use().includes(productId);

export function toggleWishlist(productId: string) {
  wishlist.set((ids) =>
    ids.includes(productId) ? ids.filter((x) => x !== productId) : [...ids, productId],
  );
}

export function saveForLater(productId: string) {
  wishlist.set((ids) => (ids.includes(productId) ? ids : [...ids, productId]));
}
