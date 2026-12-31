"use client";

import { useState } from "react";
import Link from "next/link";
import { Icon } from "@/components/fx/icon";
import { Overlay } from "@/components/fx/overlay";
import { Pic } from "@/components/fx/pic";
import { addWithNotice } from "@/components/shop/add-to-cart";
import { useShop } from "@/components/shop/shop-data";
import { FALLBACK_TILE, useCartItems } from "@/lib/cart";
import { canOrder, firstColour, priceText, quickVariant } from "@/lib/catalogue";
import { price, total } from "@/lib/format";
import { itemsTotal } from "@/lib/mock/stores";
import type { OrderItem } from "@/lib/mock/types";

export function AddedDrawer({ item, onClose }: { item: OrderItem; onClose: () => void }) {
  const { products } = useShop();
  const cart = useCartItems().items;
  // Chosen once, so the suggestion doesn't change when it is added.
  const [extra] = useState(() =>
    products.find(
      (p) =>
        p.category.slug === "audio" &&
        p.id !== item.productId &&
        canOrder(p) &&
        !cart.some((c) => c.productId === p.id),
    ),
  );
  const extraColour = extra && firstColour(extra);
  const [extraAdded, setExtraAdded] = useState(false);

  return (
    <Overlay label="Added to cart" className="drawer" onClose={onClose}>
      <div className="row between">
        <h2 className="h3">Added to your cart</h2>
        <button type="button" className="ib" aria-label="Close" onClick={onClose}>
          <Icon name="x" size={22} />
        </button>
      </div>
      <div className="row" style={{ gap: 18, padding: "16px 0", borderBlock: "1px solid #DDE2EE" }}>
        <span className="thumb" style={{ background: item.tile }}>
          <Pic src={item.image} />
        </span>
        <div style={{ flex: 1 }}>
          <h3 className="h4">{item.name}</h3>
          <p className="sm mut">
            {[item.colour, item.size, `quantity ${item.quantity}`].filter(Boolean).join(", ")}
          </p>
        </div>
        <strong className="disp">{price(item.unitPrice * item.quantity)}</strong>
      </div>
      <div className="kv b">
        <span>Cart subtotal</span>
        <span>{total(itemsTotal(cart))}</span>
      </div>
      <Link href="/cart" className="btn pri">
        View cart
      </Link>
      <Link href="/checkout" className="btn amb">
        Go to checkout
      </Link>
      <button
        type="button"
        className="link"
        style={{ alignSelf: "center", minHeight: 44 }}
        onClick={onClose}
      >
        Keep shopping
      </button>
      {extra && extraColour && (
        <div
          style={{
            marginTop: "auto",
            borderTop: "1px solid #DDE2EE",
            paddingTop: 20,
          }}
        >
          <p className="lab" style={{ marginBottom: 14 }}>
            Goes well with it
          </p>
          <div className="row" style={{ gap: 16 }}>
            <span className="thumb" style={{ background: extraColour.tile ?? FALLBACK_TILE }}>
              <Pic src={extraColour.images[0]} />
            </span>
            <div style={{ flex: 1 }}>
              <b>{extra.name}</b>
              <p className="sm mut">{priceText(extra)}</p>
            </div>
            <button
              type="button"
              className="btn sec2 s"
              disabled={extraAdded}
              onClick={() => {
                const variant = quickVariant(extra, extraColour.id);
                if (variant && addWithNotice(variant.id, 1)) setExtraAdded(true);
              }}
            >
              {extraAdded ? "Added" : "Add"}
            </button>
          </div>
        </div>
      )}
    </Overlay>
  );
}
