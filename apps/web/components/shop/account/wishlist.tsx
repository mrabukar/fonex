"use client";

import Link from "next/link";
import { Icon } from "@/components/fx/icon";
import { ProductCard } from "@/components/shop/product-card";
import { useHydrated } from "@/lib/mock/create-store";
import { useShopProducts, useWishlist } from "@/lib/mock/stores";

export function Wishlist() {
  const hydrated = useHydrated();
  const ids = useWishlist();
  const saved = useShopProducts().filter((p) => ids.includes(p.id));

  if (!hydrated) return null;

  return (
    <>
      <div className="row between" style={{ marginBottom: 24 }}>
        <h2 className="h2">Wishlist</h2>
        {saved.length > 0 && <span className="mut">{saved.length} saved</span>}
      </div>
      {saved.length ? (
        <div className="catl" style={{ display: "block" }}>
          <div className="grid4">
            {saved.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </div>
      ) : (
        <div className="empty">
          <span style={{ color: "#1A1C74" }}>
            <Icon name="heart" size={56} strokeWidth={1.6} />
          </span>
          <h3 className="h3">Nothing saved yet</h3>
          <p className="mut">Tap the heart on a product to keep it here.</p>
          <Link href="/products" className="btn pri">
            Browse products
          </Link>
        </div>
      )}
    </>
  );
}
