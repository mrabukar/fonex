"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ShopProduct } from "@fonex/shared";
import { Icon } from "@/components/fx/icon";
import { Overlay } from "@/components/fx/overlay";
import { Pic } from "@/components/fx/pic";
import { addWithNotice } from "@/components/shop/add-to-cart";
import { ProductPrice } from "@/components/shop/product-price";
import { StockLabel } from "@/components/shop/stock-label";
import { FALLBACK_TILE, useInCart } from "@/lib/cart";
import { colourStock, firstColour, quickVariant } from "@/lib/catalogue";

export function QuickLook({ product, onClose }: { product: ShopProduct; onClose: () => void }) {
  const [colour, setColour] = useState(() => firstColour(product));
  const variant = quickVariant(product, colour.id);
  const inCart = useInCart(variant?.id);
  const router = useRouter();

  return (
    <Overlay label={`Quick look: ${product.name}`} className="modal" onClose={onClose}>
      <button
        type="button"
        className="ib"
        aria-label="Close"
        onClick={onClose}
        style={{
          position: "absolute",
          right: 12,
          top: 12,
          zIndex: 2,
          background: "#fff",
        }}
      >
        <Icon name="x" size={22} />
      </button>
      <div className="ql">
        <div className="pic" style={{ background: colour.tile ?? FALLBACK_TILE }}>
          <Pic src={colour.images[0]} alt={`${product.name}, ${colour.name.toLowerCase()}`} />
        </div>
        <div className="inf">
          <StockLabel stock={colourStock(product, colour.id)} />
          <h2 className="h2">{product.name}</h2>
          <p className="mut">{product.summary}</p>
          <strong className="disp" style={{ fontSize: 26 }}>
            <ProductPrice product={product} />
          </strong>
          <div className="row" style={{ gap: 14, padding: "6px 4px" }}>
            {product.colours.map((c) => (
              <button
                key={c.id}
                type="button"
                className={c === colour ? "sw l on" : "sw l"}
                style={{ background: c.swatch }}
                aria-label={c.name}
                aria-pressed={c === colour}
                onClick={() => setColour(c)}
              />
            ))}
            <span className="sm b">{colour.name}</span>
          </div>
          {variant ? (
            <>
              <button
                type="button"
                className={inCart ? "btn amb" : "btn pri"}
                onClick={() => (inCart ? router.push("/checkout") : addWithNotice(variant.id, 1))}
              >
                {inCart ? "Go to checkout" : "Add to cart"}
              </button>
              <p role="status" className="sm in-cart">
                {inCart > 0 && (
                  <>
                    <Icon name="check" size={18} />
                    {inCart} in your cart.
                  </>
                )}
              </p>
            </>
          ) : (
            <Link href={`/contact?product=${product.slug}`} className="btn pri">
              {product.priceOnRequest ? "Ask for the price" : "Ask when it’s back"}
            </Link>
          )}
          <Link href={`/products/${product.slug}`} className="btn sec2">
            See full details
          </Link>
        </div>
      </div>
    </Overlay>
  );
}
