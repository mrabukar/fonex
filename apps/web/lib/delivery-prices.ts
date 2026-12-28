import type { AdminDeliveryRegion } from "@fonex/shared";
import { feeText } from "./catalogue";

/** What shoppers pay in each district that is on. */
export const feesOn = (region: AdminDeliveryRegion) =>
  region.districts.flatMap((d) => (d.active ? (d.feeCents ?? region.feeCents ?? []) : []));

/** "$2", or "$1.50 to $3". Empty when there are no prices. */
export function priceRange(fees: number[], between = " to ") {
  if (!fees.length) return "";
  const [low, high] = [Math.min(...fees), Math.max(...fees)];
  return low === high ? feeText(low) : `${feeText(low)}${between}${feeText(high)}`;
}
