import { z } from "zod";
import type { PaginatedResult } from "./pagination.schema";
import {
  optionalText,
  orderStageValues,
  type OrderStage,
  type PlacedOrder,
} from "./order.schema";
import { paymentMethodValues } from "./payment.schema";

type Moving = { stage: OrderStage; deliveryType: "deliver" | "collect" };

const path = (order: Moving): OrderStage[] =>
  order.deliveryType === "collect"
    ? ["to_confirm", "ready", "delivered"]
    : ["to_confirm", "ready", "with_driver", "delivered"];

/** A collected order never goes to the driver. Null when there is no step left. */
export function nextStage(order: Moving): OrderStage | null {
  const steps = path(order);
  const at = steps.indexOf(order.stage);
  return at < 0 ? null : (steps[at + 1] ?? null);
}

export function previousStage(order: Moving): OrderStage | null {
  const steps = path(order);
  return steps[steps.indexOf(order.stage) - 1] ?? null;
}

export const cancelReasons = [
  "Didn’t answer",
  "Changed their mind",
  "Not in stock",
  "Wrong or test order",
] as const;

const stage = z.enum(orderStageValues);

/** `from` is the stage the screen showed, so two people can't move the same order twice. */
export const orderMoveSchema = z.object({ from: stage, to: stage });
export type OrderMove = z.output<typeof orderMoveSchema>;

export const orderCancelSchema = z.object({
  from: stage,
  reason: z.enum(cancelReasons),
  /** Needed when money already arrived: it went back, or someone still has to send it. */
  refund: z.enum(["sent", "later"]).optional(),
  refundReference: optionalText(80),
});
export type OrderCancel = z.output<typeof orderCancelSchema>;

export const orderNoteSchema = z.object({
  note: z
    .string()
    .trim()
    .max(2000, "Use 2,000 characters or fewer")
    .transform((text) => text || null),
});

/** Orders where the team has to do something about the money, or one way to pay. */
export const orderPayFilters = ["checking", "refund_due", ...paymentMethodValues] as const;
export type OrderPayFilter = (typeof orderPayFilters)[number];

export const orderListSchema = z.object({
  stage: stage.optional(),
  /** "deliver", "collect" for every branch, or the id of the branch where it is collected. */
  place: z.string().max(60).optional(),
  pay: z.enum(orderPayFilters).optional(),
  q: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).max(100_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});
export type OrderListQuery = z.output<typeof orderListSchema>;

export type OrderEventType =
  | "confirmed"
  | "with_driver"
  | "delivered"
  | "back"
  | "no_answer"
  | "cancelled"
  | "payment_sent"
  | "payment_received"
  | "payment_not_found"
  | "payment_undone"
  | "payment_changed"
  | "payment_refunded";

export type AdminOrderRow = PlacedOrder & {
  missedCalls: number;
  /** Paid with Stripe's test keys, so it is no sale. */
  payTest: boolean;
  /** The secret part of the customer's tracking link. Null when the server can't make one. */
  trackKey: string | null;
};

export type AdminOrder = AdminOrderRow & {
  customerEmail: string | null;
  landmark: string | null;
  /** What the customer wrote for the driver. */
  note: string | null;
  teamNote: string | null;
  /** When all of it was paid, through a wallet or at the door. */
  paidAt: Date | string | null;
  /** What the customer says: the number they paid from and to, and when. */
  payFrom: string | null;
  payTo: string | null;
  paySentAt: Date | string | null;
  branch: { city: string; address: string | null } | null;
  /** The newest first. */
  events: {
    id: string;
    type: OrderEventType;
    detail: string | null;
    userName: string;
    createdAt: Date | string;
  }[];
};

export type AdminOrderList = PaginatedResult<AdminOrderRow> & {
  /** How many match the search and place at each stage. */
  counts: Record<OrderStage, number>;
};
