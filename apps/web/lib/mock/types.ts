export const stockLabels = {
  in_stock: "In stock",
  limited: "Limited stock",
  pre_order: "Pre-order",
  out_of_stock: "Out of stock",
} as const;

export type Stock = keyof typeof stockLabels;

export type Category = {
  id: string;
  name: string;
  tile: string;
  image: string;
};

export type ProductColour = {
  name: string;
  /** Any CSS background, so two-tone colours work too. */
  swatch: string;
  /** Background behind the photo. */
  tile: string;
  image: string;
  /** Extra photos added in the admin. */
  moreImages?: string[];
};

export type ProductSize = {
  /** Memory and storage, such as "4+64GB". Empty when the product has one size. */
  label: string;
  price: number | null;
  units: number | null;
};

export type ProductSpec = { label: string; value: string };

export type Product = {
  id: string;
  name: string;
  brand: string;
  categoryId: string;
  tier?: "flagship" | "mid_range";
  /** One line, shown under the name. */
  summary: string;
  description: string;
  stock: Stock;
  /** Sold without a public price: shoppers enquire instead. */
  priceOnRequest: boolean;
  visible: boolean;
  tag?: string;
  isOffer?: boolean;
  /** The photo is cut at the bottom edge, so it sits on the tile's base. */
  bleed?: boolean;
  colours: ProductColour[];
  sizes: ProductSize[];
  specs: ProductSpec[];
  /** Used by the "Biggest screens" and "Largest batteries" links. */
  screenInches?: number;
  batteryMah?: number;
  /** Order in "Newest". Higher is newer. */
  addedRank: number;
};

export type Review = {
  id: string;
  productId: string;
  stars: number;
  title: string;
  text: string;
  name: string;
  at: string;
};

export type CartLine = {
  key: string;
  productId: string;
  colour: string;
  size: string;
  quantity: number;
};

export const orderStages = [
  "to_confirm",
  "ready",
  "with_driver",
  "delivered",
  "cancelled",
] as const;

export type OrderStage = (typeof orderStages)[number];

export const orderStageLabels: Record<OrderStage, string> = {
  to_confirm: "To confirm",
  ready: "Ready to send",
  with_driver: "Out for delivery",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

export type OrderItem = {
  productId: string;
  name: string;
  colour: string;
  size: string;
  quantity: number;
  unitPrice: number;
  image: string;
  tile: string;
};

export type DeliveryType = "deliver" | "collect";
export type PaymentMethod = "mobile_money" | "card" | "bank" | "on_delivery";

export type Order = {
  id: string;
  placedAt: string;
  stage: OrderStage;
  items: OrderItem[];
  customer: { name: string; phone: string; email: string };
  delivery: {
    type: DeliveryType;
    city: string;
    district: string;
    landmark: string;
    note: string;
    fee: number;
  };
  payment: { method: PaymentMethod; paid: boolean };
  /** Calls the team made that nobody answered. */
  missedCalls: number;
  teamNote: string;
  history: { label: string; at: string }[];
  /** Belongs to the shopper signed in on this browser. */
  mine: boolean;
};

export type Enquiry = {
  id: string;
  receivedAt: string;
  name: string;
  phone: string;
  email: string;
  topic: string;
  message: string;
  productId: string | null;
  answered: boolean;
};

export type Article = {
  id: string;
  slug: string;
  title: string;
  summary: string;
  body: string;
  image: string | null;
  published: boolean;
  publishedAt: string | null;
};

export type Address = {
  id: string;
  label: string;
  city: string;
  district: string;
  landmark: string;
};

export type Shopper = {
  name: string;
  phone: string;
  email: string;
  addresses: Address[];
  notifications: Record<"orders" | "stock" | "prices" | "news", boolean>;
};
