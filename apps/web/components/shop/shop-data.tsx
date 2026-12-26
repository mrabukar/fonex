"use client";

import { createContext, useContext } from "react";
import type { Shop } from "@/lib/shop";

const ShopContext = createContext<Shop | null>(null);

/** Gives every shop screen the products and categories the server loaded. */
export function ShopData({ shop, children }: { shop: Shop; children: React.ReactNode }) {
  return <ShopContext.Provider value={shop}>{children}</ShopContext.Provider>;
}

export function useShop() {
  const shop = useContext(ShopContext);
  if (!shop) throw new Error("useShop needs <ShopData> above it");
  return shop;
}
