"use client";

import Link from "next/link";
import type { ShopProduct } from "@fonex/shared";
import { Pic } from "@/components/fx/pic";
import { ProductPrice } from "@/components/shop/product-price";
import { useShop } from "@/components/shop/shop-data";
import { FALLBACK_TILE } from "@/lib/cart";

const MOST = 4;

/** The products an article names, in the order it names them. */
export function productsIn(text: string, products: ShopProduct[]) {
  let left = text.replaceAll("&amp;", "&").toLowerCase();
  const found: { product: ShopProduct; at: number }[] = [];
  // Longest first, and taken out once found, so "Nuur X1 Pro" doesn't also count as "Nuur X1".
  for (const product of products.toSorted((a, b) => b.name.length - a.name.length)) {
    const name = product.name.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const word = new RegExp(`(?<![\\p{L}\\p{N}])${name}(?![\\p{L}\\p{N}])`, "gu");
    const at = left.search(word);
    if (at < 0) continue;
    found.push({ product, at });
    left = left.replace(word, (match) => " ".repeat(match.length));
  }
  return found.sort((a, b) => a.at - b.at).map((f) => f.product);
}

export function ArticleProducts({ text }: { text: string }) {
  const named = productsIn(text, useShop().products).slice(0, MOST);
  if (!named.length) return null;
  return (
    <aside className="art-products" aria-labelledby="in-article">
      <h2 className="h4" id="in-article">
        In this article
      </h2>
      {named.map((p) => (
        <Link
          key={p.id}
          href={`/products/${p.slug}`}
          style={{ background: p.colours[0].tile ?? FALLBACK_TILE }}
        >
          <Pic src={p.colours[0].images[0]} />
          <span>
            <b>{p.name}</b>
            <span className="disp">
              <ProductPrice product={p} />
            </span>
            <span className="link sm">See it</span>
          </span>
        </Link>
      ))}
    </aside>
  );
}
