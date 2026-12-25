import type { Metadata } from "next";
import { NewsList } from "@/components/shop/content/news-list";

export const metadata: Metadata = {
  title: "News",
  description: "Arrivals, offers and updates from Fonex.",
};

export default function Page() {
  return <NewsList />;
}
