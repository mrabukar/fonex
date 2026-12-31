import type { TrackedOrder } from "@fonex/shared";
import { ApiError, apiClient } from "./api-client";

const KEY = "fonex-track";

/** Kept until the tab closes, so a reload works but the next person on this phone sees nothing. */
export function keepTracking(number: string, phone: string) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ number, phone }));
  } catch {
    // The page only asks for the phone number again.
  }
}

/** The phone number for this order, when it was ordered or found in this tab. */
export function trackingPhone(number: string) {
  try {
    const kept = JSON.parse(sessionStorage.getItem(KEY) ?? "null") as {
      number: string;
      phone: string;
    } | null;
    return kept?.number === number ? kept.phone : "";
  } catch {
    return "";
  }
}

/** The phone number, or the key from a private link. */
export type Proof = { phone: string } | { key: string };

export const trackOrder = (number: string, proof: Proof) =>
  apiClient.post<TrackedOrder>("/api/orders/track", { number, ...proof });

/**
 * The part after # never reaches a server or its logs. Letters and digits only, because WhatsApp
 * can leave a last "-" or "_" out of a link.
 */
export const trackLink = (number: string, key: string) =>
  `${window.location.origin}/track#${number}-${key}`;

export function readTrackLink(hash: string) {
  const found = hash.match(/^#(FX-[A-Z0-9]{6})-([0-9a-f]{32})$/);
  return found ? { number: found[1], key: found[2] } : null;
}

/** What to tell the customer when it didn't work. */
export const trackProblem = (err: unknown) =>
  err instanceof ApiError && [400, 404, 429].includes(err.status)
    ? err.message
    : "We couldn’t reach Fonex. Check your connection and try again.";

export const isUnknownOrder = (err: unknown) => err instanceof ApiError && err.status === 404;
