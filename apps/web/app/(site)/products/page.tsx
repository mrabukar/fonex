import type { Metadata } from "next";
import { Suspense } from "react";
import { Catalogue } from "@/components/shop/catalogue/catalogue";

export const metadata: Metadata = {
  title: "Shop",
  description: "Phones, keypad phones, earbuds, solar fans and shop display from Fonex.",
};

export default function ProductsPage() {
  return (
    <Suspense fallback={<div style={{ minHeight: "80vh" }} />}>
      <Catalogue />
    </Suspense>
  );
}
