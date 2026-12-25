"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Icon } from "@/components/fx/icon";
import { Pic } from "@/components/fx/pic";
import { addWithNotice } from "@/components/shop/add-to-cart";
import { canBuy, lowestPrice, toggleWishlist, unitLimit, useWishlist } from "@/lib/mock/stores";
import type { Product } from "@/lib/mock/types";
import { productPrice } from "./product-price";
import { StockLabel } from "./stock-label";

/** The size the quick "add" button puts in the cart: the cheapest one in stock. */
export function defaultSize(product: Product) {
  const priced = product.sizes
    .filter((s) => s.price !== null)
    .sort((a, b) => (a.price ?? 0) - (b.price ?? 0));
  const pick = priced.find((s) => unitLimit(product, s.label) > 0) ?? priced[0] ?? product.sizes[0];
  return pick?.label ?? "";
}

export function ProductCard({
  product,
  colourIndex = 0,
  onQuickLook,
}: {
  product: Product;
  colourIndex?: number;
  onQuickLook?: (product: Product) => void;
}) {
  const [picked, setPicked] = useState(colourIndex);
  const [added, setAdded] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const saved = useWishlist().includes(product.id);
  const colour = product.colours[picked] ?? product.colours[0];
  const href = `/products/${product.id}`;
  const enquire = lowestPrice(product) === null;

  useEffect(() => () => clearTimeout(timer.current), []);

  function add() {
    const count = addWithNotice({
      productId: product.id,
      colour: colour.name,
      size: defaultSize(product),
      quantity: 1,
    });
    if (!count) return;
    setAdded(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setAdded(false), 1600);
  }

  return (
    <article className="pc">
      <div className={product.bleed ? "gr bleed" : "gr"} style={{ background: colour.tile }}>
        {product.tag && (
          <div className="tl">
            <span className="tag">{product.tag}</span>
          </div>
        )}
        <button
          type="button"
          className="ib hrt"
          aria-label={`${saved ? "Remove from" : "Add to"} wishlist: ${product.name}`}
          aria-pressed={saved}
          onClick={() => toggleWishlist(product.id)}
        >
          <Icon name="heart" size={22} strokeWidth={2} filled={saved} />
        </button>
        <Link href={href} aria-label={product.name}>
          <Pic src={colour.image} alt={`${product.name}, ${colour.name.toLowerCase()}`} />
        </Link>
        {onQuickLook && (
          <button type="button" className="qv" onClick={() => onQuickLook(product)}>
            Quick look
          </button>
        )}
      </div>
      <div className="stack" style={{ gap: 7, flex: 1 }}>
        <div className="row" style={{ gap: 10, minHeight: 26, paddingLeft: 3 }}>
          {product.colours.map((c, i) => (
            <button
              key={c.name}
              type="button"
              className={i === picked && product.colours.length > 1 ? "sw on" : "sw"}
              style={{ background: c.swatch }}
              aria-label={c.name}
              aria-pressed={i === picked}
              onClick={() => setPicked(i)}
            />
          ))}
        </div>
        <h3>
          <Link href={href}>{product.name}</Link>
        </h3>
        <p className="sp">{product.summary}</p>
        <div
          className="row between"
          style={{ marginTop: "auto", paddingTop: 6, alignItems: "flex-end" }}
        >
          <div className="stack" style={{ gap: 3 }}>
            <span className="pr" style={enquire ? { fontSize: 15 } : undefined}>
              {productPrice(product)}
            </span>
            <StockLabel stock={product.stock} />
          </div>
          {enquire ? (
            <Link
              href={`/contact?product=${product.id}`}
              className="add enq"
              aria-label={`Enquire about ${product.name}`}
            >
              Enquire
            </Link>
          ) : (
            canBuy(product) && (
              <button
                type="button"
                className={added ? "add done" : "add"}
                aria-label={added ? "Added to cart" : `Add ${product.name} to cart`}
                onClick={add}
              >
                <Icon name={added ? "check" : "plus"} strokeWidth={2.6} />
              </button>
            )
          )}
        </div>
      </div>
    </article>
  );
}
