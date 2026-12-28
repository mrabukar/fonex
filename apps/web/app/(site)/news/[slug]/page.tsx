import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArticlePage } from "@/components/shop/content/article-page";
import { loadArticle } from "@/lib/news";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const article = await loadArticle((await params).slug);
  if (!article) return { title: "Article not found" };
  const description = article.summary ?? undefined;
  return {
    title: article.title,
    description,
    openGraph: {
      type: "article",
      title: article.title,
      description,
      images: article.imageUrl ? [article.imageUrl] : undefined,
    },
  };
}

export default async function Page({ params }: Props) {
  const article = await loadArticle((await params).slug);
  if (!article) notFound();
  return <ArticlePage article={article} />;
}
