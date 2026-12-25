import { createStore } from "./create-store";
import { sampleCategories, sampleProducts } from "./catalogue";
import { sampleArticles, sampleHomepage } from "./content";
import { sampleEnquiries } from "./enquiries";
import { sampleOrders, sampleShopper } from "./orders";
import type {
  Article,
  CartLine,
  Category,
  Enquiry,
  Homepage,
  Order,
  OrderItem,
  OrderStage,
  Product,
  Review,
  Shopper,
} from "./types";

const products = createStore<Product[]>("products", sampleProducts);
const categories = createStore<Category[]>("categories", sampleCategories);
const orders = createStore<Order[]>("orders", sampleOrders);
const enquiries = createStore<Enquiry[]>("enquiries", sampleEnquiries);
const articles = createStore<Article[]>("articles", sampleArticles);
const homepage = createStore<Homepage>("homepage", sampleHomepage);
const cart = createStore<CartLine[]>("cart", []);
const wishlist = createStore<string[]>("wishlist", []);
// Empty on purpose: no invented reviews.
const reviews = createStore<Review[]>("reviews", []);
const shopper = createStore<Shopper>("shopper", sampleShopper);

export const useProducts = products.use;
export const useCategories = categories.use;
export const useOrders = orders.use;
export const useEnquiries = enquiries.use;
export const useArticles = articles.use;
export const useHomepage = homepage.use;
export const useCart = cart.use;
export const useWishlist = wishlist.use;
export const useReviews = reviews.use;
export const useShopper = shopper.use;

/** What shoppers can see: visible products, and only the colours that have a photo. */
export function useShopProducts(): Product[] {
  return products
    .use()
    .filter((p) => p.visible && p.colours.some((c) => c.image))
    .map((p) =>
      p.colours.every((c) => c.image) ? p : { ...p, colours: p.colours.filter((c) => c.image) },
    );
}

/* Products */

export function lowestPrice(product: Product): number | null {
  if (product.priceOnRequest) return null;
  const prices = product.sizes.map((s) => s.price).filter((p): p is number => p !== null);
  return prices.length ? Math.min(...prices) : null;
}

/** Shoppers can add it to the cart: it has a price and it isn't sold out. */
export function canBuy(product: Product) {
  return lowestPrice(product) !== null && product.stock !== "out_of_stock";
}

export function updateProduct(id: string, change: Partial<Product>) {
  products.set((all) => all.map((p) => (p.id === id ? { ...p, ...change } : p)));
}

export function saveProduct(product: Product) {
  products.set((all) =>
    all.some((p) => p.id === product.id)
      ? all.map((p) => (p.id === product.id ? product : p))
      : [product, ...all],
  );
}

export function deleteProduct(id: string) {
  products.set((all) => all.filter((p) => p.id !== id));
  cart.set((lines) => lines.filter((l) => l.productId !== id));
  wishlist.set((ids) => ids.filter((x) => x !== id));
}

export function slugify(text: string) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

/** Adds -2, -3 and so on until nothing else uses the slug. */
export function freeSlug(text: string, taken: string[]) {
  const base = slugify(text) || "item";
  let slug = base;
  for (let n = 2; taken.includes(slug); n++) slug = `${base}-${n}`;
  return slug;
}

/* Reviews */

export function addReview(review: Omit<Review, "id" | "at">) {
  reviews.set((all) => [{ ...review, id: `r${Date.now()}`, at: new Date().toISOString() }, ...all]);
}

/* Categories */

export function addCategory(name: string) {
  categories.set((all) => [
    ...all,
    {
      id: freeSlug(
        name,
        all.map((c) => c.id),
      ),
      name,
      tile: "#F4F6FB",
      image: "/shop/logo.webp",
    },
  ]);
}

export function renameCategory(id: string, name: string) {
  categories.set((all) => all.map((c) => (c.id === id ? { ...c, name } : c)));
}

export function moveCategory(id: string, by: -1 | 1) {
  categories.set((all) => {
    const from = all.findIndex((c) => c.id === id);
    const to = from + by;
    if (from < 0 || to < 0 || to >= all.length) return all;
    const next = [...all];
    [next[from], next[to]] = [next[to], next[from]];
    return next;
  });
}

/* Cart and wishlist */

/** The most one cart can hold of a size, across all colours. Pre-orders and uncounted stock have no limit. */
export function unitLimit(product: Product, sizeLabel: string) {
  if (product.stock === "pre_order") return Infinity;
  const size = product.sizes.find((s) => s.label === sizeLabel) ?? product.sizes[0];
  return size?.units ?? Infinity;
}

/** Adds as many as stock allows and returns how many that was. */
export function addToCart(line: Omit<CartLine, "key">): number {
  const product = products.get().find((p) => p.id === line.productId);
  if (!product) return 0;
  const inCart = cart
    .get()
    .filter((l) => l.productId === line.productId && l.size === line.size)
    .reduce((sum, l) => sum + l.quantity, 0);
  const quantity = Math.max(0, Math.min(line.quantity, unitLimit(product, line.size) - inCart));
  if (!quantity) return 0;

  const key = [line.productId, line.colour, line.size].join("|");
  cart.set((lines) =>
    lines.some((l) => l.key === key)
      ? lines.map((l) => (l.key === key ? { ...l, quantity: l.quantity + quantity } : l))
      : [...lines, { ...line, quantity, key }],
  );
  return quantity;
}

export function setCartQuantity(key: string, quantity: number) {
  cart.set((lines) =>
    lines.map((l) => (l.key === key ? { ...l, quantity: Math.max(1, quantity) } : l)),
  );
}

export function removeFromCart(key: string) {
  cart.set((lines) => lines.filter((l) => l.key !== key));
}

export function restoreCartLine(line: CartLine, index: number) {
  cart.set((lines) => [...lines.slice(0, index), line, ...lines.slice(index)]);
}

export function toggleWishlist(productId: string) {
  wishlist.set((ids) =>
    ids.includes(productId) ? ids.filter((x) => x !== productId) : [...ids, productId],
  );
}

export function saveForLater(productId: string) {
  wishlist.set((ids) => (ids.includes(productId) ? ids : [...ids, productId]));
}

/**
 * Cart lines with their product, photo and price. Lines that can no longer be bought are left out,
 * and quantities are cut to what is in stock. `max` is the most this line can go up to.
 */
export function useCartItems(): (OrderItem & {
  key: string;
  product: Product;
  max: number;
})[] {
  const lines = cart.use();
  const all = products.use();
  const used = new Map<string, number>();
  const items = lines.flatMap((line) => {
    const product = all.find((p) => p.id === line.productId && p.visible);
    if (!product || !canBuy(product)) return [];
    const colour = product.colours.find((c) => c.name === line.colour) ?? product.colours[0];
    const size = product.sizes.find((s) => s.label === line.size) ?? product.sizes[0];
    const stockKey = `${product.id}|${size.label}`;
    const limit = unitLimit(product, size.label);
    const taken = used.get(stockKey) ?? 0;
    const quantity = Math.min(line.quantity, limit - taken);
    if (quantity < 1) return [];
    used.set(stockKey, taken + quantity);
    return [
      {
        key: line.key,
        product,
        productId: product.id,
        name: product.name,
        colour: colour.name,
        size: size.label,
        quantity,
        limit,
        stockKey,
        unitPrice: size.price ?? lowestPrice(product) ?? 0,
        image: colour.image,
        tile: colour.tile,
      },
    ];
  });
  return items.map(({ limit, stockKey, ...item }) => ({
    ...item,
    max: limit - (used.get(stockKey) ?? 0) + item.quantity,
  }));
}

export function itemsTotal(items: Pick<OrderItem, "quantity" | "unitPrice">[]) {
  return items.reduce((sum, i) => sum + i.quantity * i.unitPrice, 0);
}

export function unitCount(items: Pick<OrderItem, "quantity">[]) {
  return items.reduce((sum, i) => sum + i.quantity, 0);
}

/* Orders */

export function orderTotal(order: Order) {
  return itemsTotal(order.items) + order.delivery.fee;
}

export function orderTitle(order: Order) {
  const [first, ...rest] = order.items;
  if (rest.length) return `${first.name} and ${rest.length} more`;
  return first.quantity > 1 ? `${first.name}, ${first.quantity} units` : first.name;
}

export function placeOrder(
  details: Pick<Order, "customer" | "delivery" | "payment" | "items">,
): Order {
  const now = new Date().toISOString();
  const highest = Math.max(0, ...orders.get().map((o) => Number(o.id.slice(3))));
  const order: Order = {
    ...details,
    id: `FX-${String(highest + 1).padStart(6, "0")}`,
    placedAt: now,
    stage: "to_confirm",
    missedCalls: 0,
    teamNote: "",
    history: [{ label: "Order placed", at: now }],
    mine: true,
  };
  orders.set((all) => [order, ...all]);
  cart.set([]);
  return order;
}

const nextStage: Partial<Record<OrderStage, { stage: OrderStage; action: string; log: string }>> = {
  to_confirm: {
    stage: "ready",
    action: "Confirmed by phone",
    log: "Confirmed",
  },
  ready: {
    stage: "with_driver",
    action: "Hand to driver",
    log: "Left with driver",
  },
  with_driver: {
    stage: "delivered",
    action: "Mark delivered",
    log: "Delivered",
  },
};

/** The button to show for an order, or undefined when nothing is left to do. */
export function nextStep(stage: OrderStage) {
  return nextStage[stage];
}

export function advanceOrder(id: string) {
  orders.set((all) =>
    all.map((o) => {
      const next = nextStage[o.stage];
      if (o.id !== id || !next) return o;
      return {
        ...o,
        stage: next.stage,
        payment: next.stage === "delivered" ? { ...o.payment, paid: true } : o.payment,
        history: [...o.history, { label: next.log, at: new Date().toISOString() }],
      };
    }),
  );
}

export function cancelOrder(id: string) {
  orders.set((all) =>
    all.map((o) =>
      o.id === id
        ? {
            ...o,
            stage: "cancelled",
            history: [...o.history, { label: "Cancelled", at: new Date().toISOString() }],
          }
        : o,
    ),
  );
}

export function updateOrder(id: string, change: Partial<Order>) {
  orders.set((all) => all.map((o) => (o.id === id ? { ...o, ...change } : o)));
}

/* Enquiries */

export function addEnquiry(details: Omit<Enquiry, "id" | "receivedAt" | "answered">) {
  enquiries.set((all) => [
    {
      ...details,
      id: `e${Date.now()}`,
      receivedAt: new Date().toISOString(),
      answered: false,
    },
    ...all,
  ]);
}

export function setEnquiryAnswered(id: string, answered: boolean) {
  enquiries.set((all) => all.map((e) => (e.id === id ? { ...e, answered } : e)));
}

/* News, homepage and shopper */

export function saveArticle(article: Article) {
  articles.set((all) =>
    all.some((a) => a.id === article.id)
      ? all.map((a) => (a.id === article.id ? article : a))
      : [article, ...all],
  );
}

export function deleteArticle(id: string) {
  articles.set((all) => all.filter((a) => a.id !== id));
}

export function saveHomepage(next: Homepage) {
  homepage.set(next);
}

export function updateShopper(change: Partial<Shopper>) {
  shopper.set((s) => ({ ...s, ...change }));
}
