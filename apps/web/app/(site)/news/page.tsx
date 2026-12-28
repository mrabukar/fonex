import type { Metadata } from "next";
import { NewsList } from "@/components/shop/content/news-list";
import { loadNews } from "@/lib/news";

export const metadata: Metadata = {
  title: "News",
  description: "Arrivals, offers and updates from Fonex.",
};

type Props = { searchParams: Promise<{ page?: string | string[]; q?: string | string[] }> };

export default async function Page({ searchParams }: Props) {
  const params = await searchParams;
  const page = Math.min(Math.max(Math.floor(Number(params.page)) || 1, 1), 10_000);
  const search = String(params.q ?? "")
    .trim()
    .slice(0, 100);
  return <NewsList news={await loadNews(page, search)} search={search} />;
}
