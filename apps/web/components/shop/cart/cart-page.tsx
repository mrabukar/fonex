"use client";

import { useState } from "react";
import Link from "next/link";
import { Icon } from "@/components/fx/icon";
import { Orbit } from "@/components/fx/orbit";
import { Pic } from "@/components/fx/pic";
import { Quantity } from "@/components/fx/quantity";
import { LoadFailed } from "@/components/shop/load-failed";
import { ProductCard } from "@/components/shop/product-card";
import { useShop } from "@/components/shop/shop-data";
import { StockLabel } from "@/components/shop/stock-label";
import { plural, total } from "@/lib/format";
import { useHydrated } from "@/lib/mock/create-store";
import { supportPhone } from "@/lib/mock/settings";
import {
  type CartLine,
  MAX_QUANTITY,
  removeFromCart,
  restoreCartLine,
  saveForLater,
  setCartQuantity,
  useCart,
  useCartItems,
} from "@/lib/cart";
import { itemsTotal, unitCount } from "@/lib/mock/stores";

export function CartPage() {
  const hydrated = useHydrated();
  const lines = useCart();
  const { items, gone } = useCartItems();
  const { failed } = useShop();
  const [removed, setRemoved] = useState<{
    line: CartLine;
    index: number;
    name: string;
    saved: boolean;
  } | null>(null);

  if (!hydrated) return <div style={{ minHeight: "80vh" }} />;

  function remove(key: string, name: string, savedProduct?: string) {
    const index = lines.findIndex((l) => l.variantId === key);
    setRemoved({
      line: lines[index],
      index,
      name,
      saved: Boolean(savedProduct),
    });
    if (savedProduct) saveForLater(savedProduct);
    removeFromCart([key]);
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

  // Things that were switched off or taken down since they were added.
  const names = [...new Set(gone.flatMap((g) => g.name ?? []))];
  const goneNote = gone.length > 0 && (
    <div
      className="row between wr"
      role="status"
      style={{
        background: "#FFF1D6",
        color: "#704400",
        borderRadius: 12,
        padding: "10px 16px",
        marginBottom: 20,
      }}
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

  if (failed && lines.length)
    return (
      <LoadFailed
        title="Your cart didn’t load"
        text="Nothing was lost. Check your connection and try again."
      />
    );

  if (!items.length) {
    return (
      <div className="wrap" style={{ paddingBlock: "44px 72px" }}>
        {goneNote}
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
      {goneNote}
      <div className="two">
        <div>
          <ul style={{ borderTop: "1px solid #DDE2EE" }}>
            {items.map((item) => (
              <li className="ln" key={item.key}>
                <Link
                  href={`/products/${item.product.slug}`}
                  className="thumb"
                  style={{ background: item.tile }}
                  aria-hidden
                  tabIndex={-1}
                >
                  <Pic src={item.image} />
                </Link>
                <div className="stack" style={{ gap: 6 }}>
                  <h2 className="h4">
                    <Link href={`/products/${item.product.slug}`}>{item.name}</Link>
                  </h2>
                  <p className="sm mut">{[item.colour, item.size].filter(Boolean).join(", ")}</p>
                  <StockLabel stock={item.product.stock} />
                  {item.quantity >= MAX_QUANTITY && (
                    <p className="sm mut" role="status">
                      You can order up to {MAX_QUANTITY}. Call us if you need more.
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
                      onClick={() => remove(item.key, item.name, item.productId)}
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
                  style={{
                    alignItems: "flex-end",
                    justifyContent: "space-between",
                  }}
                >
                  <strong className="disp" style={{ fontSize: 19 }}>
                    {total(item.unitPrice * item.quantity)}
                  </strong>
                  <Quantity
                    value={item.quantity}
                    name={item.name}
                    max={MAX_QUANTITY}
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
            <span className="mut">Chosen at checkout</span>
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
            style={{
              alignItems: "flex-start",
              borderTop: "1px solid #C6CEE4",
              paddingTop: 18,
            }}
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
  const arrivals = useShop().products.slice(0, 4);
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
      {arrivals.length > 0 && (
        <div className="head">
          <h2 className="h2">New arrivals</h2>
        </div>
      )}
      <div className="rail">
        {arrivals.map((p) => (
          <ProductCard key={p.id} product={p} />
        ))}
      </div>
    </>
  );
}
