import type { Metadata } from "next";
import { CheckoutPage } from "@/components/shop/checkout/checkout-page";
import { ShopData } from "@/components/shop/shop-data";
import { loadShop } from "@/lib/shop";

export const metadata: Metadata = { title: "Checkout" };

export default async function Page() {
  return (
    <div className="fx" style={{ minHeight: "100dvh" }}>
      <ShopData shop={await loadShop()}>
        <CheckoutPage />
      </ShopData>
    </div>
  );
}
