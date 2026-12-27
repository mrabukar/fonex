"use client";

import { removeFromCart } from "@/lib/cart";
import { plural } from "@/lib/format";

/** Things that were switched off or taken down since they were added to the cart. */
export function GoneNote({ gone }: { gone: { variantId: string; name: string | null }[] }) {
  if (!gone.length) return null;
  const names = [...new Set(gone.flatMap((g) => g.name ?? []))];
  return (
    <div
      className="row between wr heads-up"
      role="status"
      style={{ paddingBlock: 10, marginBottom: 20 }}
    >
      <span>
        {names.length ? names.join(", ") : plural(gone.length, "item")} can’t be ordered right now,
        so {gone.length === 1 ? "it isn’t" : "they aren’t"} in your total.
      </span>
      <button
        type="button"
        className="btn s"
        onClick={() => removeFromCart(gone.map((g) => g.variantId))}
      >
        Remove from cart
      </button>
    </div>
  );
}
