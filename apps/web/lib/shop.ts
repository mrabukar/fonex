import { cache } from "react";
import { connection } from "next/server";
import type { ShopHomepage, ShopListItem, ShopProduct, ShopProductDetails } from "@fonex/shared";
import { ApiError, apiClient, fetchAllPages } from "./api-client";

export type ShopCategory = Pick<ShopListItem, "id" | "name" | "slug" | "imageUrl" | "tile">;
export type Shop = {
  /** Newest first. */
  products: ShopProduct[];
  categories: ShopCategory[];
  /** True when the API didn't answer. The other pages still open. */
  failed: boolean;
};

/** Everything shoppers can see, read again for every page load so admin changes show at once. */
export async function loadShop(): Promise<Shop> {
  // Never at build time: the API may be off then, and an empty shop would be saved in the page.
  await connection();
  try {
    const [products, categories] = await Promise.all([
      apiClient.get<ShopProduct[]>("/api/shop/products"),
      fetchAllPages<ShopCategory & { position: number }>("/api/categories", {}),
    ]);
    categories.sort((a, b) => a.position - b.position);
    return { products, categories, failed: false };
  } catch (err) {
    console.error("The shop's products didn't load", err);
    return { products: [], categories: [], failed: true };
  }
}

/** One product, or null when shoppers can't see it. Shared by the page and its title. */
export const loadProduct = cache(async (slug: string) => {
  try {
    return await apiClient.get<ShopProductDetails>(
      `/api/shop/products/${encodeURIComponent(slug)}`,
    );
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) return null;
    throw err;
  }
});

/** What staff chose for the homepage. Without it, the page fills itself from the products. */
export async function loadHomepage(): Promise<ShopHomepage> {
  await connection();
  try {
    return await apiClient.get<ShopHomepage>("/api/homepage");
  } catch (err) {
    console.error("The homepage choices didn't load", err);
    return { headline: null, hidden: [], banner: [], featured: [] };
  }
}
