"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { ShopProduct } from "@fonex/shared";
import { Icon } from "@/components/fx/icon";
import { Pic } from "@/components/fx/pic";
import { addWithNotice } from "@/components/shop/add-to-cart";
import { FALLBACK_TILE, toggleWishlist, useIsSaved } from "@/lib/cart";
import { colourStock, firstColour, quickVariant } from "@/lib/catalogue";
import { ProductPrice } from "./product-price";
import { StockLabel } from "./stock-label";

export function ProductCard({
  product,
  onQuickLook,
}: {
  product: ShopProduct;
  onQuickLook?: (product: ShopProduct) => void;
}) {
  const [picked, setPicked] = useState(() => firstColour(product).id);
  const [added, setAdded] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const saved = useIsSaved(product.id);
  const colour = product.colours.find((c) => c.id === picked) ?? product.colours[0];
  const variant = quickVariant(product, colour.id);
  const href = `/products/${product.slug}`;

  useEffect(() => () => clearTimeout(timer.current), []);

  function add() {
    if (!variant || !addWithNotice(variant.id, 1)) return;
    setAdded(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setAdded(false), 1600);
  }

  return (
    <article className="pc">
      <div className="gr" style={{ background: colour.tile ?? FALLBACK_TILE }}>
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
          <Pic src={colour.images[0]} alt={`${product.name}, ${colour.name.toLowerCase()}`} />
        </Link>
        {onQuickLook && (
          <button type="button" className="qv" onClick={() => onQuickLook(product)}>
            Quick look
          </button>
        )}
      </div>
      <div className="stack" style={{ gap: 7, flex: 1 }}>
        <div className="row" style={{ gap: 10, minHeight: 26, paddingLeft: 3 }}>
          {product.colours.map((c) => (
            <button
              key={c.id}
              type="button"
              className={c === colour && product.colours.length > 1 ? "sw on" : "sw"}
              style={{ background: c.swatch }}
              aria-label={c.name}
              aria-pressed={c === colour}
              onClick={() => setPicked(c.id)}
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
            <span className="pr" style={product.priceOnRequest ? { fontSize: 15 } : undefined}>
              <ProductPrice product={product} />
            </span>
            <StockLabel stock={colourStock(product, colour.id)} />
          </div>
          {product.priceOnRequest ? (
            <Link
              href={`/contact?product=${product.slug}`}
              className="add enq"
              aria-label={`Enquire about ${product.name}`}
            >
              Enquire
            </Link>
          ) : (
            variant && (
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
