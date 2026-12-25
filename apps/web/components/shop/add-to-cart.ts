import { toast } from "sonner";
import { addToCart } from "@/lib/mock/stores";
import type { CartLine } from "@/lib/mock/types";

/** Adds to the cart and says so when there isn't enough stock. Returns how many were added. */
export function addWithNotice(line: Omit<CartLine, "key">) {
  const added = addToCart(line);
  if (added < line.quantity) {
    toast(
      added
        ? `We only had ${added} more in stock, so we added ${added}.`
        : "Your cart already has all we have in stock.",
      { id: "stock-limit" },
    );
  }
  return added;
}
