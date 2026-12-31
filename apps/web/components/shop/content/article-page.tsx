import Link from "next/link";
import { articleText, type NewsItem, type NewsPage } from "@fonex/shared";
import { Icon } from "@/components/fx/icon";
import { date } from "@/lib/format";
import { ArticleProducts } from "./article-products";
import { ArticleShare } from "./article-share";
import { ArticleCards, ArticleImage } from "./news-list";

export function ArticlePage({ article, more }: { article: NewsPage; more: NewsItem[] }) {
  return (
    <div className="wrap art">
      <article>
        <div className="art-bar" aria-hidden="true" />
        <Link href="/news" className="art-back">
          <Icon name="back" size={18} />
          All news
        </Link>
        <h1 className="disp">{article.title}</h1>
        {article.summary && <p className="nw-sum">{article.summary}</p>}
        {article.imageUrl && (
          <div className="shot">
            <ArticleImage image={article.imageUrl} eager />
          </div>
        )}
        <div className="art-cols">
          <div className="art-info">
            <p className="mut">
              {article.publishedAt && <span>{date(String(article.publishedAt))}</span>}
              <span>{article.minutes} min read</span>
            </p>
            <ArticleShare title={article.title} />
          </div>
          {/* The API removes unsafe HTML before it saves an article. */}
          <div className="article-prose" dangerouslySetInnerHTML={{ __html: article.body }} />
          <ArticleProducts
            text={articleText([article.title, article.summary, article.body].join(" "))}
          />
        </div>
      </article>
      {more.length > 0 && (
        <section className="art-more">
          <h2 className="h2">Keep reading</h2>
          <ArticleCards articles={more} />
        </section>
      )}
    </div>
  );
}
