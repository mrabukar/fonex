"use client";

import { useState } from "react";
import Link from "next/link";
import { Icon } from "@/components/fx/icon";
import { Orbit } from "@/components/fx/orbit";
import { Pic } from "@/components/fx/pic";
import { Quantity } from "@/components/fx/quantity";
import { ProductCard } from "@/components/shop/product-card";
import { StockLabel } from "@/components/shop/stock-label";
import { plural, total } from "@/lib/format";
import { useHydrated } from "@/lib/mock/create-store";
import { deliveryOptions, supportPhone } from "@/lib/mock/settings";
import {
  itemsTotal,
  removeFromCart,
  restoreCartLine,
  saveForLater,
  setCartQuantity,
  unitCount,
  useCart,
  useCartItems,
  useShopProducts,
} from "@/lib/mock/stores";
import type { CartLine } from "@/lib/mock/types";

export function CartPage() {
  const hydrated = useHydrated();
  const lines = useCart();
  const items = useCartItems();
  const [removed, setRemoved] = useState<{
    line: CartLine;
    index: number;
    name: string;
    saved: boolean;
  } | null>(null);

  if (!hydrated) return <div style={{ minHeight: "80vh" }} />;

  function remove(key: string, name: string, saved = false) {
    const index = lines.findIndex((l) => l.key === key);
    setRemoved({ line: lines[index], index, name, saved });
    if (saved) saveForLater(lines[index].productId);
    removeFromCart(key);
  }

  const undo = removed && (
    <div
      className="row between"
      role="status"
      style={{
        background: "#0B1226",
        color: "#fff",
        borderRadius: 12,
        padding: "8px 8px 8px 20px",
        marginTop: 20,
      }}
    >
      <span>
        {removed.name} {removed.saved ? "moved to your wishlist" : "removed"}
      </span>
      <button
        type="button"
        className="btn s"
        style={{ color: "#F5A623" }}
        onClick={() => {
          restoreCartLine(removed.line, removed.index);
          setRemoved(null);
        }}
      >
        Undo
      </button>
    </div>
  );

  if (!items.length) {
    return (
      <div className="wrap" style={{ paddingBlock: "44px 72px" }}>
        {undo}
        <EmptyCart />
      </div>
    );
  }

  const subtotal = itemsTotal(items);

  return (
    <div className="wrap" style={{ paddingBlock: "44px 72px" }}>
      <h1 className="h1" style={{ marginBottom: 28 }}>
        Your cart
      </h1>
      <div className="two">
        <div>
          <ul style={{ borderTop: "1px solid #DDE2EE" }}>
            {items.map((item) => (
              <li className="ln" key={item.key}>
                <Link
                  href={`/products/${item.productId}`}
                  className="thumb"
                  style={{ background: item.tile }}
                  aria-hidden
                  tabIndex={-1}
                >
                  <Pic src={item.image} />
                </Link>
                <div className="stack" style={{ gap: 6 }}>
                  <h2 className="h4">
                    <Link href={`/products/${item.productId}`}>{item.name}</Link>
                  </h2>
                  <p className="sm mut">{[item.colour, item.size].filter(Boolean).join(", ")}</p>
                  <StockLabel stock={item.product.stock} />
                  {item.quantity >= item.max && (
                    <p className="sm mut" role="status">
                      That’s all we have in stock.
                    </p>
                  )}
                  <div className="row wr no-m" style={{ gap: 20, marginTop: "auto" }}>
                    <button
                      type="button"
                      className="link sm"
                      style={{ minHeight: 32 }}
                      onClick={() => remove(item.key, item.name)}
                    >
                      Remove
                    </button>
                    <button
                      type="button"
                      className="link sm"
                      style={{ minHeight: 32 }}
                      onClick={() => remove(item.key, item.name, true)}
                    >
                      Move to wishlist
                    </button>
                  </div>
                </div>
                <button
                  type="button"
                  className="link sm only-m"
                  style={{ gridColumn: 2, minHeight: 44, alignItems: "center" }}
                  onClick={() => remove(item.key, item.name)}
                >
                  Remove
                </button>
                <div
                  className="lt stack"
                  style={{ alignItems: "flex-end", justifyContent: "space-between" }}
                >
                  <strong className="disp" style={{ fontSize: 19 }}>
                    {total(item.unitPrice * item.quantity)}
                  </strong>
                  <Quantity
                    value={item.quantity}
                    name={item.name}
                    max={item.max}
                    onChange={(n) => setCartQuantity(item.key, n)}
                  />
                </div>
              </li>
            ))}
          </ul>
          {undo}
        </div>
        <aside className="sum" aria-label="Order summary">
          <h2 className="h3">Summary</h2>
          <div className="kv">
            <span>Subtotal, {plural(unitCount(items), "item")}</span>
            <b>{total(subtotal)}</b>
          </div>
          <div className="kv">
            <span>Delivery</span>
            <span className="mut">From {total(deliveryOptions.deliver.fee)}, or collect free</span>
          </div>
          <div className="kv" style={{ borderTop: "1px solid #C6CEE4", paddingTop: 18 }}>
            <strong className="disp" style={{ fontSize: 20 }}>
              Total
            </strong>
            <strong className="disp" style={{ fontSize: 26 }}>
              {total(subtotal)}
            </strong>
          </div>
          <Link href="/checkout" className="btn pri full">
            Check out
          </Link>
          <Link href="/products" className="btn full" style={{ minHeight: 44 }}>
            Keep shopping
          </Link>
          <p
            className="sm mut row"
            style={{ alignItems: "flex-start", borderTop: "1px solid #C6CEE4", paddingTop: 18 }}
          >
            <Icon name="info" />
            <span>Questions before you order? Call {supportPhone.label}.</span>
          </p>
        </aside>
      </div>
      <div className="buybar">
        <div>
          <span className="sm mut">Total</span>
          <strong className="disp" style={{ fontSize: 20, display: "block" }}>
            {total(subtotal)}
          </strong>
        </div>
        <Link href="/checkout" className="btn pri" style={{ flex: 1 }}>
          Check out
        </Link>
      </div>
    </div>
  );
}

function EmptyCart() {
  const arrivals = [...useShopProducts()].sort((a, b) => b.addedRank - a.addedRank).slice(0, 4);
  return (
    <>
      <div className="empty" style={{ paddingBlock: "24px 72px" }}>
        <div
          style={{
            position: "relative",
            width: 260,
            height: 260,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Orbit style={{ position: "absolute", inset: 0, width: 260 }} />
          <span style={{ color: "#1A1C74" }}>
            <Icon name="bag" size={76} />
          </span>
        </div>
        <h1 className="h1">Your cart is empty</h1>
        <p className="lead" style={{ maxWidth: 420 }}>
          Add a phone, some earbuds or a solar fan and it will wait for you here.
        </p>
        <div className="row wr" style={{ justifyContent: "center" }}>
          <Link href="/products" className="btn pri">
            Start shopping
          </Link>
          <Link href="/account/wishlist" className="btn sec2">
            Open your wishlist
          </Link>
        </div>
      </div>
      <div className="head">
        <h2 className="h2">New arrivals</h2>
      </div>
      <div className="rail">
        {arrivals.map((p) => (
          <ProductCard key={p.id} product={p} />
        ))}
      </div>
    </>
  );
}
