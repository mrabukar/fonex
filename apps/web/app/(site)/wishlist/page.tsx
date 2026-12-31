import type { Metadata } from "next";
import { Wishlist } from "@/components/shop/wishlist";

export const metadata: Metadata = { title: "Wishlist" };

export default function Page() {
  return <Wishlist />;
}
