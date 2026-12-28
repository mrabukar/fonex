import Link from "next/link";
import type { NewsItem, PaginatedResult } from "@fonex/shared";
import { Orbit } from "@/components/fx/orbit";
import { Pic } from "@/components/fx/pic";
import { date } from "@/lib/format";

/** The cover photo, or the Fonex rings without one. */
export function ArticleImage({ image, eager = false }: { image: string | null; eager?: boolean }) {
  if (!image) return <Orbit style={{ width: "32%", color: "#C6CEE4" }} />;
  return (
    <Pic src={image} eager={eager} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
  );
}

export function NewsList({ news }: { news: PaginatedResult<NewsItem> | null }) {
  return (
    <div className="wrap" style={{ paddingBlock: "44px 88px" }}>
      <h1 className="h1" style={{ marginBottom: 32 }}>
        News
      </h1>
      {!news && <p className="lead">The news didn’t load. Reload the page to try again.</p>}
      {news?.data.length === 0 && (
        <p className="lead">
          {news.page > 1 ? "There is no more news." : "Nothing here yet. Check back soon."}
        </p>
      )}
      <div className="news-grid">
        {news?.data.map((a) => (
          <article key={a.slug}>
            <Link href={`/news/${a.slug}`}>
              <span className="shot">
                <ArticleImage image={a.imageUrl} />
              </span>
              {a.publishedAt && <span className="sm mut">{date(String(a.publishedAt))}</span>}
              <h2 className="h3">{a.title}</h2>
              {a.summary && <p className="mut">{a.summary}</p>}
            </Link>
          </article>
        ))}
      </div>
      {news && (news.page > 1 || news.page < news.totalPages) && (
        <nav className="row" aria-label="Pages of news" style={{ marginTop: 48 }}>
          {news.page > 1 && (
            <Link
              href={news.page > 2 ? `/news?page=${news.page - 1}` : "/news"}
              className="btn sec2"
            >
              Newer
            </Link>
          )}
          {news.page < news.totalPages && (
            <Link href={`/news?page=${news.page + 1}`} className="btn sec2">
              Older
            </Link>
          )}
        </nav>
      )}
    </div>
  );
}
