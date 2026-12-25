"use client";

import Link from "next/link";
import { Orbit } from "@/components/fx/orbit";
import { Pic } from "@/components/fx/pic";
import { date } from "@/lib/format";
import { useArticles } from "@/lib/mock/stores";
import type { Article } from "@/lib/mock/types";

/** Cut-out product photos sit inside the frame. Uploaded photos fill it. */
export function ArticleImage({ image, eager = false }: { image: string | null; eager?: boolean }) {
  if (!image) return <Orbit style={{ width: "32%", color: "#C6CEE4" }} />;
  const cutOut = image.startsWith("/shop/");
  return (
    <Pic
      src={image}
      eager={eager}
      style={
        cutOut
          ? { height: "78%", objectFit: "contain" }
          : { width: "100%", height: "100%", objectFit: "cover" }
      }
    />
  );
}

export function publishedArticles(articles: Article[]) {
  return articles
    .filter((a) => a.published)
    .sort((a, b) => (b.publishedAt ?? "").localeCompare(a.publishedAt ?? ""));
}

export function NewsList() {
  const articles = publishedArticles(useArticles());

  return (
    <div className="wrap" style={{ paddingBlock: "44px 88px" }}>
      <h1 className="h1" style={{ marginBottom: 32 }}>
        News
      </h1>
      {articles.length === 0 && <p className="lead">Nothing here yet. Check back soon.</p>}
      <div className="news-grid">
        {articles.map((a) => (
          <article key={a.id}>
            <Link href={`/news/${a.slug}`}>
              <span className="shot">
                <ArticleImage image={a.image} />
              </span>
              {a.publishedAt && <span className="sm mut">{date(a.publishedAt)}</span>}
              <h2 className="h3">{a.title}</h2>
              <p className="mut">{a.summary}</p>
            </Link>
          </article>
        ))}
      </div>
    </div>
  );
}
