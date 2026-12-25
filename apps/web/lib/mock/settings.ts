import type { DeliveryType, PaymentMethod } from "./types";

// Every fee, time and method below is a stand-in. None of them is confirmed.

export const deliveryOptions: Record<DeliveryType, { name: string; note: string; fee: number }> = {
  deliver: {
    name: "Deliver to me",
    note: "$3, one to two days (sample)",
    fee: 3,
  },
  collect: {
    name: "Collect in Mogadishu",
    note: "Free, from the Fonex shop (sample)",
    fee: 0,
  },
};

export const paymentOptions: Record<PaymentMethod, { name: string; note: string }> = {
  mobile_money: { name: "Mobile money", note: "Provider to be chosen" },
  card: { name: "Card", note: "Provider to be chosen" },
  bank: { name: "Bank transfer", note: "We send the account details" },
  on_delivery: { name: "Pay on delivery", note: "Pay when it arrives" },
};

/** What shoppers can choose at checkout. Add a method here once its provider is connected. */
export const checkoutPayments: PaymentMethod[] = ["on_delivery"];

export function paymentLabel(method: PaymentMethod, delivery: DeliveryType) {
  return method === "on_delivery" && delivery === "collect"
    ? { name: "Pay when you collect", note: "Pay at the Fonex shop" }
    : paymentOptions[method];
}

export const cities = ["Mogadishu"];

export const supportPhone = {
  label: "+252-77-2000043",
  href: "tel:+252772000043",
  whatsapp: "252772000043",
};
export const supportEmail = "info@fonexsupply.com";

/**
 * While true, checkout says plainly that orders are samples and don't reach Fonex.
 * Set it to false once orders are saved by the API.
 */
export const isPreview = true;
