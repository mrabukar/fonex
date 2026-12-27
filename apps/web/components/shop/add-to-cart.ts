import { toast } from "sonner";
import { MAX_QUANTITY } from "@fonex/shared";
import { addToCart } from "@/lib/cart";

/** Adds to the cart and says so when the limit was reached. Returns how many were added. */
export function addWithNotice(variantId: string, quantity: number) {
  const added = addToCart(variantId, quantity);
  if (added < quantity)
    toast(`You can order up to ${MAX_QUANTITY} of one item. Message us if you need more.`, {
      id: "cart-limit",
    });
  return added;
}
