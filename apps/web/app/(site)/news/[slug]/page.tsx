import type { Metadata } from "next";
import { ArticlePage } from "@/components/shop/content/article-page";
import { sampleArticles } from "@/lib/mock/content";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const article = sampleArticles.find((a) => a.slug === slug && a.published);
  return article ? { title: article.title, description: article.summary } : { title: "News" };
}

export default async function Page({ params }: Props) {
  const { slug } = await params;
  return <ArticlePage slug={slug} />;
}
