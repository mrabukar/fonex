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
  with_driver: "With the driver",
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

export const heroThemes = {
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
} as const;

export type HeroTheme = keyof typeof heroThemes;

export type HeroSlide = {
  id: string;
  productId: string;
  line: string;
  image: string;
  theme: HeroTheme;
  /** yyyy-mm-dd, or empty to keep it up. */
  from: string;
  until: string;
};

export const homeSections = {
  categories: "Shop by category",
  arrivals: "New arrivals",
  feature: "KXD 15C feature",
  best: "Best sellers",
  offer: "Solar offer",
  brands: "Featured brands",
} as const;

export type HomeSection = keyof typeof homeSections;

export type Homepage = {
  headline: string;
  slides: HeroSlide[];
  hidden: HomeSection[];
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
