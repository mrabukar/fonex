import type { Metadata } from "next";
import { HomePage } from "@/components/shop/home/home-page";

export const metadata: Metadata = {
  title: { absolute: "Fonex: phones, audio and solar in Mogadishu" },
  description: "Shop genuine phones, earbuds and solar fans from Fonex in Mogadishu, Somalia.",
};

export default function Page() {
  return <HomePage />;
}
