import type { PaymentMethod, TrackedOrder } from "@fonex/shared";
import { apiClient, ApiError } from "./api-client";
import type { Proof } from "./track-order";

/** Tells the team to look for the money. It isn't paid before they find it. */
export const sayPaid = (number: string, proof: Proof, from: string) =>
  apiClient.post<TrackedOrder>("/api/orders/paid", { number, ...proof, from });

export const changeMethod = (number: string, proof: Proof, method: PaymentMethod) =>
  apiClient.post<TrackedOrder>("/api/orders/payment-method", { number, ...proof, method });

export const payProblem = (err: unknown) =>
  err instanceof ApiError && [400, 404, 409, 429].includes(err.status)
    ? err.message
    : "We couldn’t reach Fonex. Check your connection and try again.";

/** Stripe's page for this order. Null when it is paid already. */
export const startCard = (number: string, proof: Proof) =>
  apiClient.post<{ url: string | null }>("/api/orders/card", { number, ...proof });

/** Asks Stripe whether the card payment went through. */
export const checkCard = (number: string, proof: Proof) =>
  apiClient.post<TrackedOrder>("/api/orders/card/check", { number, ...proof });
