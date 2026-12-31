import { z } from "zod";
import type { PaymentMethod } from "./payment.schema";

const day = z.iso.date("Choose a day");
const DAY = 24 * 60 * 60 * 1000;
/** The longest report: two years. */
export const MAX_REPORT_DAYS = 731;

/** Both days are Mogadishu days, and both count. */
export const reportQuerySchema = z
  .object({ from: day, to: day })
  .refine((q) => q.from <= q.to, { message: "The first day must come before the last", path: ["from"] })
  .refine((q) => (Date.parse(q.to) - Date.parse(q.from)) / DAY < MAX_REPORT_DAYS, {
    message: "Choose two years or less",
    path: ["from"],
  });

/** Profit is only known for items that had a cost when they were ordered. */
export type ReportProfit = {
  profitCents: number;
  /** The sales that profit was worked out from. */
  coveredCents: number;
};

/** One day. Sales are the items only, on the day they were handed over. */
export type ReportDay = { day: string; salesCents: number; orders: number };

export type ReportGroup = ReportProfit & {
  name: string;
  sold: number;
  salesCents: number;
  prevCents: number;
};

export type ReportProduct = ReportGroup & {
  productId: string;
  category: string;
  brand: string | null;
  prevSold: number;
  /** A version has no cost price today, so its next orders won't have a profit. */
  needsCost: boolean;
};

/** One phone number is one customer. */
export type ReportCustomer = {
  name: string;
  phone: string;
  orders: number;
  salesCents: number;
};

/** Without an order for this many days, a customer who bought twice is worth a message. */
export const QUIET_DAYS = 60;

export type ReportPlace = {
  name: string;
  /** Delivered in the period. */
  orders: number;
  salesCents: number;
  prevCents: number;
  deliveryCents: number;
  /** Cancelled in the period. */
  cancelled: number;
};

export type ReportSum = { count: number; cents: number };

/** In minutes. Null when no order took that step. */
export type ReportSpeed = {
  toConfirm: number | null;
  toSend: number | null;
  onRoad: number | null;
  total: number | null;
};

export type Report = {
  from: string;
  to: string;
  /** The period it is compared with. */
  prevFrom: string;
  prevTo: string;
  /**
   * Sales count orders delivered or picked up, on the day they were handed over. Cancelled orders
   * and test card payments never count. Profit is before rent, salaries and driver costs.
   */
  figures: ReportProfit & {
    salesCents: number;
    prevSalesCents: number;
    delivered: number;
    prevDelivered: number;
    deliveryCents: number;
  };
  days: ReportDay[];
  prevDays: ReportDay[];
  /** Orders placed, Saturday first, each day in 8 parts of three hours from midnight. */
  hours: number[][];
  /** The most sales first, like every list here. */
  categories: ReportGroup[];
  brands: ReportGroup[];
  /** Delivered to customers, or picked up at a branch. */
  ways: { pickup: boolean; name: string; orders: number; salesCents: number }[];
  products: ReportProduct[];
  /** In the shop now, but nothing was sold in the period. */
  unsold: { id: string; name: string }[];
  /** Who received an order. New means they had never received one before the period. */
  customers: {
    fresh: number;
    back: number;
    freshCents: number;
    backCents: number;
    /** How many there were in the period before. */
    before: number;
    /** The ten who spent the most. */
    top: (ReportCustomer & { fresh: boolean })[];
    /** Bought twice or more, but not lately. As it is today, whatever the period. */
    quiet: {
      count: number;
      /** The twenty who spent the most, over all their orders. */
      top: (ReportCustomer & { days: number; lastItem: string })[];
    };
  };
  /** Where orders were delivered to. Pickups are in `ways`. */
  regions: (ReportPlace & { districts: ReportPlace[] })[];
  /** Counted on the day the money came in, with delivery fees. So it differs from sales. */
  money: {
    inCents: number;
    prevInCents: number;
    refundCents: number;
    refunds: number;
    /** One row for each number that received money. The most first. */
    accounts: {
      method: PaymentMethod;
      /** Null for money taken at the door, or when nobody knew the number. */
      receiver: string | null;
      /** The branches that use this number today. Empty for a number that was replaced. */
      owners: string[];
      payments: number;
      cents: number;
    }[];
    /** These three are as they are today, whatever the period. */
    toCheck: ReportSum;
    toRefund: ReportSum;
    /** Paid, but not handed over yet. */
    notSent: ReportSum;
  };
  work: {
    /** The middle order of those handed over in the period. */
    speed: ReportSpeed;
    prevSpeed: ReportSpeed;
    cancelled: ReportSum & { reasons: (ReportSum & { reason: string })[] };
    missedCalls: number;
    /** Received in the period, and how many of those are answered by now. */
    messages: { received: number; answered: number; minutes: number | null };
    /** By name, so it isn't a ranking. */
    team: {
      name: string;
      confirmed: number;
      handedOver: number;
      cancelled: number;
      payments: number;
      calls: number;
      messages: number;
    }[];
  };
};

export const reportWeekdays = [
  "Saturday",
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
] as const;

/** 0 is midnight, 15 is 3 pm. */
export const reportHour = (hour: number) =>
  hour % 24 === 0 ? "midnight" : hour === 12 ? "noon" : `${hour % 12} ${hour < 12 ? "am" : "pm"}`;

/** Fewer orders than this say nothing about when people buy. */
const ENOUGH_ORDERS = 10;

const dollars = (cents: number) =>
  `$${(cents / 100).toLocaleString("en-US", {
    minimumFractionDigits: cents % 100 ? 2 : 0,
    maximumFractionDigits: 2,
  })}`;
const count = (n: number, one: string) => `${n} ${n === 1 ? one : `${one}s`}`;

/** One finding of the report, and what it is about. */
export type ReportFinding = {
  about: "category" | "best" | "fell" | "busy" | "unsold";
  text: string;
};

/**
 * The report in words. Fixed rules on the figures, so it never says more than they do. Profit is
 * left out, because the words are always in the PDF.
 */
export function reportStory(report: Report): { headline: string; details: ReportFinding[] } {
  const { figures, products, categories, hours, unsold } = report;
  const { salesCents, prevSalesCents, delivered } = figures;
  const details: ReportFinding[] = [];

  let headline: string;
  if (delivered === 0) headline = "Nothing was handed over in this period.";
  else if (prevSalesCents === 0)
    headline = `Sales were ${dollars(salesCents)}, from ${count(delivered, "order")}.`;
  else {
    const pct = Math.round(((salesCents - prevSalesCents) / prevSalesCents) * 100);
    headline =
      pct === 0
        ? `Sales held steady at ${dollars(salesCents)}.`
        : `Sales ${pct > 0 ? "grew" : "fell"} ${Math.abs(pct)}% to ${dollars(salesCents)}.`;
  }

  const top = categories[0];
  if (top && salesCents > 0 && categories.length > 1)
    details.push({
      about: "category",
      text: `${top.name} made up ${Math.round((top.salesCents / salesCents) * 100)}% of sales.`,
    });
  const best = products[0];
  if (best)
    details.push({
      about: "best",
      text: `${best.name} brought in the most: ${dollars(best.salesCents)} from ${best.sold} sold.`,
    });
  const fell = products
    .filter((p) => p.sold > 0 && p.prevCents > p.salesCents)
    .sort((a, b) => b.prevCents - b.salesCents - (a.prevCents - a.salesCents))[0];
  if (fell)
    details.push({
      about: "fell",
      text: `${fell.name} fell the most, from ${dollars(fell.prevCents)} to ${dollars(fell.salesCents)}.`,
    });

  const placed = hours.flat().reduce((sum, n) => sum + n, 0);
  if (placed >= ENOUGH_ORDERS) {
    const most = Math.max(...hours.flat());
    const busiest = hours.flatMap((row, d) =>
      row.flatMap((n, part) => (n === most ? [{ d, part }] : [])),
    );
    // A tie has no busiest time.
    if (busiest.length === 1) {
      const { d, part } = busiest[0];
      details.push({
        about: "busy",
        text: `Most orders came in on ${reportWeekdays[d]}s, from ${reportHour(part * 3)} to ${reportHour(part * 3 + 3)}.`,
      });
    }
  }
  if (delivered > 0 && unsold.length > 0)
    details.push({
      about: "unsold",
      text: `${count(unsold.length, "product")} in the shop sold nothing.`,
    });
  return { headline, details };
}
