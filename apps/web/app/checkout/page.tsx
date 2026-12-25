import type { Metadata } from "next";
import { CheckoutPage } from "@/components/shop/checkout/checkout-page";

export const metadata: Metadata = { title: "Checkout" };

export default function Page() {
  return (
    <div className="fx" style={{ minHeight: "100dvh" }}>
      <CheckoutPage />
    </div>
  );
}
