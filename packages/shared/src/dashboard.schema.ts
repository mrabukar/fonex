import { z } from "zod";
import type { OrderEventType } from "./order-admin.schema";
import type { OnlineMethod, PaymentMethod } from "./payment.schema";

export const dashboardPeriods = ["today", "7", "30", "month"] as const;
export type DashboardPeriod = (typeof dashboardPeriods)[number];
export const dashboardQuerySchema = z.object({
  period: z.enum(dashboardPeriods).default("7"),
});

/** One hour of today, or one Mogadishu day. Sales are the items only. */
export type DashboardBucket = {
  /** When it starts. */
  at: string;
  salesCents: number;
  /** The same hour yesterday, or the same day of the period before. */
  prevCents: number;
  orders: number;
};

export type DashboardOrder = {
  number: string;
  customerName: string;
  customerPhone: string;
  totalCents: number;
  paid: "paid" | "part" | null;
  /** How many items, counting each one bought. */
  items: number;
  firstItem: string;
  createdAt: string;
};

export type DashboardActivity = {
  at: string;
  /** placed: the customer placed the order. message: an enquiry came in. news: an article went out. */
  type: OrderEventType | "placed" | "message" | "news";
  /** The order it is about. Null for a message or news. */
  number: string | null;
  who: string;
  detail: string | null;
};

export type Dashboard = {
  period: DashboardPeriod;
  /** Today: by hour. Otherwise by day. */
  hourly: boolean;
  counts: {
    toConfirm: number;
    toCheck: number;
    refundDue: number;
    ready: number;
    withDriver: number;
    enquiries: number;
    outOfStock: number;
    /** Homepage banners that end within three days. */
    ending: number;
  };
  /** When the oldest of each was placed, or sent for messages. Null when none is waiting. */
  oldest: Record<
    "toConfirm" | "toCheck" | "refundDue" | "ready" | "withDriver" | "enquiries",
    string | null
  >;
  /**
   * Sales count orders delivered or picked up, on the day they were handed over. Cancelled orders
   * and test card payments never count. `prev` is the period just before, as long.
   */
  figures: {
    salesCents: number;
    prevSalesCents: number;
    delivered: number;
    prevDelivered: number;
    /** Only known for items that had a cost when they were ordered, out of coveredCents of sales. */
    profitCents: number;
    coveredCents: number;
    /** Orders placed in the period, and how many of them were cancelled. */
    placed: number;
    cancelled: number;
    /** The reason given most often. */
    topReason: string | null;
  };
  buckets: DashboardBucket[];
  /** What arrived in the period, by wallet. on_delivery is money taken at the door. */
  moneyIn: { method: PaymentMethod; cents: number }[];
  refundsCents: number;
  /** Most sold first. */
  best: {
    productId: string;
    name: string;
    imageUrl: string;
    tile: string | null;
    sold: number;
    cents: number;
  }[];
  /** Delivery orders placed in the period and not cancelled. Most first, like every list here. */
  regions: { name: string; orders: number; districts: { name: string; orders: number }[] }[];
  pickups: number;
  /**
   * People who ordered in the period, told apart by phone number. Cancelled orders don't count.
   * `fresh` never ordered before it.
   */
  customers: {
    fresh: number;
    back: number;
    /** What they ordered in the period, items only. */
    top: { name: string; phone: string; orders: number; cents: number; fresh: boolean }[];
  };
  shop: {
    shown: number;
    onOffer: number;
    /** Products with a version that has no cost price. */
    noCost: { count: number; firstId: string | null };
  };
  branches: {
    id: string;
    name: string;
    city: string;
    openDays: number[];
    opensAt: string | null;
    closesAt: string | null;
    products: number;
    /** Pickup orders placed in the period. */
    pickups: number;
  }[];
  messages: {
    /** Waiting longest first. */
    waiting: { id: string; name: string; about: string; at: string }[];
    /** For messages sent in the period and answered. */
    answerMinutes: number | null;
  };
  website: {
    /** What shoppers see on the homepage now. */
    banners: { name: string; endsAt: string | null }[];
    featured: number;
    news: { title: string; at: string } | null;
  };
  /** Orders placed in the period: how far they got, and how long each step took on average. */
  flow: {
    placed: number;
    confirmed: number;
    sent: number;
    delivered: number;
    toConfirmMinutes: number | null;
    toSendMinutes: number | null;
    onRoadMinutes: number | null;
    totalMinutes: number | null;
  };
  /** The latest, newest first. */
  activity: DashboardActivity[];
  /** The orders waiting longest for their call. Not those still waiting for a payment. */
  toCall: DashboardOrder[];
  todo: {
    noPrice: number;
    noSpecs: { count: number; firstId: string | null };
    noPhoto: { count: number; firstId: string | null };
    /** Numbers customers can't pay to until a test payment arrived. */
    untested: { wallet: OnlineMethod; branchName: string | null }[];
  };
};

export const dashboardFindSchema = z.object({ q: z.string().trim().min(1).max(100) });

export type DashboardFound = {
  orders: { number: string; customerName: string }[];
  products: { id: string; name: string }[];
};
