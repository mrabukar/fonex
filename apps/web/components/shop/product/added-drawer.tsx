"use client";

import { useState } from "react";
import Link from "next/link";
import { Icon } from "@/components/fx/icon";
import { Overlay } from "@/components/fx/overlay";
import { Pic } from "@/components/fx/pic";
import { addWithNotice } from "@/components/shop/add-to-cart";
import { defaultSize } from "@/components/shop/product-card";
import { price, total } from "@/lib/format";
import { canBuy, itemsTotal, lowestPrice, useCartItems } from "@/lib/mock/stores";
import type { OrderItem, Product } from "@/lib/mock/types";

export function AddedDrawer({
  item,
  products,
  onClose,
}: {
  item: OrderItem;
  products: Product[];
  onClose: () => void;
}) {
  const cart = useCartItems();
  // Chosen once, so the suggestion doesn't change when it is added.
  const [extra] = useState(() =>
    products.find(
      (p) =>
        p.categoryId === "audio" &&
        p.id !== item.productId &&
        canBuy(p) &&
        !cart.some((c) => c.productId === p.id),
    ),
  );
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
      {extra && (
        <div style={{ marginTop: "auto", borderTop: "1px solid #DDE2EE", paddingTop: 20 }}>
          <p className="lab" style={{ marginBottom: 14 }}>
            Add earbuds
          </p>
          <div className="row" style={{ gap: 16 }}>
            <span className="thumb" style={{ background: extra.colours[0].tile }}>
              <Pic src={extra.colours[0].image} />
            </span>
            <div style={{ flex: 1 }}>
              <b>{extra.name}</b>
              <p className="sm mut">{price(lowestPrice(extra) ?? 0)}</p>
            </div>
            <button
              type="button"
              className="btn sec2 s"
              disabled={extraAdded}
              onClick={() => {
                const count = addWithNotice({
                  productId: extra.id,
                  colour: extra.colours[0].name,
                  size: defaultSize(extra),
                  quantity: 1,
                });
                if (count) setExtraAdded(true);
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
