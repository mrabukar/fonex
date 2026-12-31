"use client";

import Link from "next/link";
import { Icon } from "@/components/fx/icon";
import { ProductCard } from "@/components/shop/product-card";
import { useWishlist } from "@/lib/cart";
import { useHydrated } from "@/lib/mock/create-store";

export function Wishlist() {
  const hydrated = useHydrated();
  const saved = useWishlist();

  if (!hydrated) return <div style={{ minHeight: "80vh" }} />;

  return (
    <div className="wrap" style={{ paddingBlock: "44px 72px" }}>
      <div className="row between" style={{ marginBottom: 24 }}>
        <h1 className="h1">Wishlist</h1>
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
          <h2 className="h3">Nothing saved yet</h2>
          <p className="mut">Tap the heart on a product to keep it here.</p>
          <Link href="/products" className="btn pri">
            Browse products
          </Link>
        </div>
      )}
    </div>
  );
}
