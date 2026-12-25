"use client";

import Link from "next/link";
import { Icon } from "@/components/fx/icon";
import { date } from "@/lib/format";
import { useHydrated } from "@/lib/mock/create-store";
import { useArticles } from "@/lib/mock/stores";
import { ArticleImage } from "./news-list";

export function ArticlePage({ slug }: { slug: string }) {
  const hydrated = useHydrated();
  const article = useArticles().find((a) => a.slug === slug && a.published);

  if (!article) {
    if (!hydrated) return <div style={{ minHeight: "80vh" }} />;
    return (
      <div className="wrap empty" style={{ paddingBlock: 96 }}>
        <h1 className="h2">We can’t find that article</h1>
        <Link href="/news" className="btn pri">
          All news
        </Link>
      </div>
    );
  }

  return (
    <article className="wrap" style={{ paddingBlock: "36px 88px", maxWidth: 880 }}>
      <Link href="/news" className="row b" style={{ minHeight: 44, gap: 8, width: "fit-content" }}>
        <Icon name="back" size={18} />
        All news
      </Link>
      <h1 className="h1" style={{ marginTop: 20 }}>
        {article.title}
      </h1>
      {article.publishedAt && (
        <p className="mut" style={{ marginTop: 14 }}>
          {date(article.publishedAt)}
        </p>
      )}
      {article.image && (
        <div className="shot" style={{ marginTop: 32 }}>
          <ArticleImage image={article.image} eager />
        </div>
      )}
      {/* Written in the admin on this same browser. The API must clean article HTML before it is shown to others. */}
      <div
        className="article-prose"
        style={{ marginTop: 36, fontSize: 18 }}
        dangerouslySetInnerHTML={{ __html: article.body }}
      />
    </article>
  );
}
