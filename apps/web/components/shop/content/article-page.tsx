import Link from "next/link";
import type { NewsPage } from "@fonex/shared";
import { Icon } from "@/components/fx/icon";
import { date } from "@/lib/format";
import { ArticleImage } from "./news-list";

export function ArticlePage({ article }: { article: NewsPage }) {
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
          {date(String(article.publishedAt))}
        </p>
      )}
      {article.imageUrl && (
        <div className="shot" style={{ marginTop: 32 }}>
          <ArticleImage image={article.imageUrl} eager />
        </div>
      )}
      {/* The API removes unsafe HTML before it saves an article. */}
      <div
        className="article-prose"
        style={{ marginTop: 36, fontSize: 18 }}
        dangerouslySetInnerHTML={{ __html: article.body }}
      />
    </article>
  );
}
