import type { Metadata } from "next";
import { NewsList } from "@/components/shop/content/news-list";
import { loadNews } from "@/lib/news";

export const metadata: Metadata = {
  title: "News",
  description: "Arrivals, offers and updates from Fonex.",
};

type Props = { searchParams: Promise<{ page?: string | string[] }> };

export default async function Page({ searchParams }: Props) {
  const page = Math.floor(Number((await searchParams).page)) || 1;
  return <NewsList news={await loadNews(Math.min(Math.max(page, 1), 10_000))} />;
}
