import Form from "next/form";
import Link from "next/link";
import type { NewsItem, PaginatedResult } from "@fonex/shared";
import { Icon } from "@/components/fx/icon";
import { Orbit } from "@/components/fx/orbit";
import { Pic } from "@/components/fx/pic";
import { date, month, plural } from "@/lib/format";

/** The cover photo, or the Fonex rings without one. */
export function ArticleImage({ image, eager = false }: { image: string | null; eager?: boolean }) {
  if (!image) return <Orbit style={{ width: "32%", color: "#C6CEE4" }} />;
  return (
    <Pic src={image} eager={eager} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
  );
}

export function NewsList({
  news,
  search,
}: {
  news: PaginatedResult<NewsItem> | null;
  search: string;
}) {
  // The big stories only open the first page. Search results and older pages are a plain list.
  const front = !search && news?.page === 1;
  const articles = news?.data ?? [];
  const [lead, ...next] = front ? articles.slice(0, 4) : [];
  const rest = front ? articles.slice(4) : articles;
  const pageHref = (page: number) => {
    const params = new URLSearchParams();
    if (search) params.set("q", search);
    if (page > 1) params.set("page", String(page));
    return params.size ? `/news?${params}` : "/news";
  };

  return (
    <div className="wrap nw">
      <div className="nw-head">
        <h1 className="h1">News</h1>
        <Form action="/news" className="srch" role="search">
          <Icon name="search" />
          <input
            key={search}
            type="search"
            name="q"
            defaultValue={search}
            maxLength={100}
            placeholder="Search the news"
            aria-label="Search the news"
          />
        </Form>
      </div>

      {!news && <p className="lead">The news didn’t load. Reload the page to try again.</p>}
      {news && search && (
        <p className="nw-found" role="status">
          {news.total ? plural(news.total, "article") : "Nothing"} found for “{search}”.{" "}
          <Link href="/news" className="link">
            Show all news
          </Link>
        </p>
      )}
      {news && !search && !articles.length && (
        <p className="lead">
          {news.page > 1 ? "There is no more news." : "Nothing here yet. Check back soon."}
        </p>
      )}

      {lead && (
        <Link href={`/news/${lead.slug}`} className="nw-lead">
          <span className="shot">
            <ArticleImage image={lead.imageUrl} eager />
          </span>
          <span>
            <ArticleMeta article={lead} />
            <h2 className="disp">{lead.title}</h2>
            {lead.summary && <span className="nw-sum">{lead.summary}</span>}
            <span className="btn pri">Read the story</span>
          </span>
        </Link>
      )}
      {next.length > 0 && <ArticleCards articles={next} />}

      {byMonth(rest).map(({ name, list }) => (
        <section className="nw-month" key={name}>
          <h2 className="h3">{name}</h2>
          <ul>
            {list.map((a) => (
              <li key={a.slug}>
                <Link href={`/news/${a.slug}`}>
                  <span>
                    <h3 className="disp">{a.title}</h3>
                    {a.summary && <span className="mut">{a.summary}</span>}
                    <ArticleMeta article={a} />
                  </span>
                  <span className="shot">
                    <ArticleImage image={a.imageUrl} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}

      {news && (news.page > 1 || news.page < news.totalPages) && (
        <nav className="row" aria-label="Pages of news" style={{ marginTop: 48 }}>
          {news.page > 1 && (
            <Link href={pageHref(news.page - 1)} className="btn sec2">
              Newer
            </Link>
          )}
          {news.page < news.totalPages && (
            <Link href={pageHref(news.page + 1)} className="btn sec2">
              Older
            </Link>
          )}
        </nav>
      )}
    </div>
  );
}

export function ArticleCards({ articles }: { articles: NewsItem[] }) {
  return (
    <ul className="nw-cards">
      {articles.map((a) => (
        <li key={a.slug}>
          <Link href={`/news/${a.slug}`}>
            <span className="shot">
              <ArticleImage image={a.imageUrl} />
            </span>
            <h3 className="disp">{a.title}</h3>
            <ArticleMeta article={a} />
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function ArticleMeta({ article }: { article: NewsItem }) {
  return (
    <span className="nw-meta">
      {article.publishedAt && `${date(String(article.publishedAt))}, `}
      {article.minutes} min read
    </span>
  );
}

function byMonth(articles: NewsItem[]) {
  const months: { name: string; list: NewsItem[] }[] = [];
  for (const article of articles) {
    const name = article.publishedAt ? month(String(article.publishedAt)) : "Earlier";
    const last = months.at(-1);
    if (last?.name === name) last.list.push(article);
    else months.push({ name, list: [article] });
  }
  return months;
}
