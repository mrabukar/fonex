import type { Metadata } from "next";
import { CheckoutPage } from "@/components/shop/checkout/checkout-page";
import { ShopData } from "@/components/shop/shop-data";
import { loadDelivery, loadShop } from "@/lib/shop";

export const metadata: Metadata = { title: "Checkout" };

export default async function Page() {
  const [shop, regions] = await Promise.all([loadShop(), loadDelivery()]);
  return (
    <div className="fx" style={{ minHeight: "100dvh" }}>
      <ShopData shop={shop}>
        <CheckoutPage regions={regions} />
      </ShopData>
    </div>
  );
}
