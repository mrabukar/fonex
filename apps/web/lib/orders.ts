import type { AdminOrder, AdminOrderRow, OrderStage } from "@fonex/shared";
import { whatsAppLink } from "./branches";
import { dateTime } from "./format";
import { trackLink } from "./track-order";

export const ORDERS = "/api/admin/orders";

type Going = Pick<AdminOrderRow, "stage" | "deliveryType">;

/** The parts of the ring that are gold. */
export const stageMarks = {
  to_confirm: "s0",
  ready: "s1",
  with_driver: "s2",
  delivered: "s3",
  cancelled: "sx",
} as const;

export function stageText({ stage, deliveryType }: Going) {
  const collect = deliveryType === "collect";
  return {
    to_confirm: "To confirm",
    ready: collect ? "Ready for pickup" : "Getting ready",
    with_driver: "Out for delivery",
    delivered: collect ? "Picked up" : "Delivered",
    cancelled: "Cancelled",
  }[stage];
}

/** What the button for the next step says. */
export function stepText({ stage, deliveryType }: Going) {
  const steps: Partial<Record<OrderStage, string>> = {
    to_confirm: "Confirm order",
    ready: deliveryType === "collect" ? "Picked up and paid" : "Send out for delivery",
    with_driver: "Delivered and paid",
  };
  return steps[stage];
}

export function eventText(
  { type, detail }: AdminOrder["events"][number],
  deliveryType: AdminOrder["deliveryType"],
) {
  return {
    confirmed: "Confirmed",
    with_driver: "Sent out for delivery",
    delivered: deliveryType === "collect" ? "Picked up and paid" : "Delivered and paid",
    back: "Went back a step",
    no_answer: "No answer",
    cancelled: detail ? `Cancelled: ${detail}` : "Cancelled",
  }[type];
}

/** How the customer gets the order, in the words of the checkout, and where. */
export const wayText = ({ deliveryType }: Pick<AdminOrderRow, "deliveryType">) =>
  deliveryType === "collect" ? "In-store pickup" : "Delivery";
export const placeText = (order: AdminOrderRow) =>
  order.deliveryType === "collect"
    ? (order.branchName ?? "")
    : `${order.district}, ${order.region}`;

/** An invoice until it is paid, and a receipt after that. */
export const paperName = ({ stage }: Pick<AdminOrderRow, "stage">) =>
  stage === "delivered" ? "Receipt" : "Invoice";

/** A WhatsApp message to the customer that already says who is writing. */
export const orderChat = (order: AdminOrderRow) =>
  whatsAppLink(
    order.customerPhone,
    `Hi ${order.customerName.split(/\s+/)[0]}, this is Fonex about your order ${order.number}.`,
  );

/** A WhatsApp message with the private tracking link, for orders that are on their way. */
export function trackingChat(order: AdminOrderRow) {
  if (!order.trackKey || (order.stage !== "ready" && order.stage !== "with_driver")) return null;
  const news =
    order.stage === "with_driver"
      ? `is on its way to ${order.district}`
      : order.deliveryType === "collect"
        ? `is ready for pickup at ${order.branchName}`
        : "is confirmed";
  return whatsAppLink(
    order.customerPhone,
    `Hi ${order.customerName.split(/\s+/)[0]}, this is Fonex. Your order ${order.number} ${news}. Follow it here: ${trackLink(order.number, order.trackKey)}`,
  );
}

/** +252612345678 as 061 234 5678, the way people here say it. */
export function phoneText(phone: string) {
  const somali = phone.match(/^\+252(\d{2})(\d{3})(\d{4})$/);
  return somali ? `0${somali[1]} ${somali[2]} ${somali[3]}` : phone;
}

/** "12 min ago" for today, and the date after that. */
export function agoText(at: Date | string, now: Date | null) {
  const minutes = now ? Math.floor((now.getTime() - new Date(at).getTime()) / 60_000) : Infinity;
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return hours === 1 ? "1 hour ago" : `${hours} hours ago`;
  return dateTime(String(at));
}

const CHANGED = "fonex-orders-changed";

/** Tells the menu to count the waiting orders again. */
export const ordersChanged = () => window.dispatchEvent(new Event(CHANGED));

export function onOrdersChanged(run: () => void) {
  window.addEventListener(CHANGED, run);
  return () => window.removeEventListener(CHANGED, run);
}
