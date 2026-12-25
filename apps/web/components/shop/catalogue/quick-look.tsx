"use client";

import { useState } from "react";
import Link from "next/link";
import { Icon } from "@/components/fx/icon";
import { Overlay } from "@/components/fx/overlay";
import { Pic } from "@/components/fx/pic";
import { addWithNotice } from "@/components/shop/add-to-cart";
import { defaultSize } from "@/components/shop/product-card";
import { productPrice } from "@/components/shop/product-price";
import { StockLabel } from "@/components/shop/stock-label";
import { canBuy } from "@/lib/mock/stores";
import type { Product } from "@/lib/mock/types";

export function QuickLook({ product, onClose }: { product: Product; onClose: () => void }) {
  const [picked, setPicked] = useState(0);
  const [added, setAdded] = useState(false);
  const colour = product.colours[picked];

  return (
    <Overlay label={`Quick look: ${product.name}`} className="modal" onClose={onClose}>
      <button
        type="button"
        className="ib"
        aria-label="Close"
        onClick={onClose}
        style={{ position: "absolute", right: 12, top: 12, zIndex: 2, background: "#fff" }}
      >
        <Icon name="x" size={22} />
      </button>
      <div className="ql">
        <div className="pic" style={{ background: colour.tile }}>
          <Pic src={colour.image} alt={`${product.name}, ${colour.name.toLowerCase()}`} />
        </div>
        <div className="inf">
          <StockLabel stock={product.stock} />
          <h2 className="h2">{product.name}</h2>
          <p className="mut">{product.description}</p>
          <strong className="disp" style={{ fontSize: 26 }}>
            {productPrice(product)}
          </strong>
          <div className="row" style={{ gap: 14, padding: "6px 4px" }}>
            {product.colours.map((c, i) => (
              <button
                key={c.name}
                type="button"
                className={i === picked ? "sw l on" : "sw l"}
                style={{ background: c.swatch }}
                aria-label={c.name}
                aria-pressed={i === picked}
                onClick={() => {
                  setPicked(i);
                  setAdded(false);
                }}
              />
            ))}
            <span className="sm b">{colour.name}</span>
          </div>
          {canBuy(product) ? (
            <button
              type="button"
              className="btn pri"
              onClick={() => {
                const count = addWithNotice({
                  productId: product.id,
                  colour: colour.name,
                  size: defaultSize(product),
                  quantity: 1,
                });
                if (count) setAdded(true);
              }}
            >
              {added && <Icon name="check" />}
              {added ? "Added to cart" : "Add to cart"}
            </button>
          ) : (
            <Link href={`/contact?product=${product.id}`} className="btn pri">
              Enquire
            </Link>
          )}
          <Link href={`/products/${product.id}`} className="btn sec2">
            See full details
          </Link>
        </div>
      </div>
    </Overlay>
  );
}
