import type { PlacedOrder } from "@fonex/shared";

export type Placed = {
  order: PlacedOrder;
  /** The branch and its address, or the district and landmark. */
  place: string;
  /** The way to the branch. */
  directions: string | null;
};

const KEY = "fonex-last-order";

/** Kept until the tab closes, so the ticket survives a reload but not the next person's visit. */
export function keepLastOrder(placed: Placed) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(placed));
  } catch {
    // The ticket still shows. It only won't come back after a reload.
  }
}

export function lastOrder(): Placed | null {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) ?? "null") as Placed | null;
  } catch {
    return null;
  }
}
