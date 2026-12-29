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
  /** placed: the customer placed the order. */
  type: OrderEventType | "placed";
  number: string;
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
  };
  /**
   * Sales count orders delivered or picked up, on the day they were handed over. Cancelled orders
   * and test card payments never count. `prev` is the period just before, as long.
   */
  figures: {
    salesCents: number;
    prevSalesCents: number;
    delivered: number;
    prevDelivered: number;
    deliveryCents: number;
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
  /** Orders placed in the period, by district or pickup branch. Most first. */
  places: { name: string; pickup: boolean; orders: number }[];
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
