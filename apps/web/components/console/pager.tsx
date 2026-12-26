import { Icon } from "@/components/fx/icon";
import { pageSizes } from "@/lib/use-list-view";

/** 1 … 4 5 6 … 12. A gap is null. */
function numbers(page: number, pages: number) {
  const near = new Set([1, page - 1, page, page + 1, pages]);
  if (page <= 3) [2, 3, 4].forEach((n) => near.add(n));
  if (page >= pages - 2) [pages - 3, pages - 2, pages - 1].forEach((n) => near.add(n));
  const shown = [...near].filter((n) => n >= 1 && n <= pages).sort((a, b) => a - b);
  return shown.flatMap((n, i) => (i && n - shown[i - 1] > 1 ? [null, n] : [n]));
}

/** Shows nothing until a list is longer than the shortest page. */
export function Pager({
  label,
  total,
  page,
  pages,
  size,
  onPage,
  onSize,
}: {
  label: string;
  total: number;
  page: number;
  pages: number;
  size: number;
  onPage: (page: number) => void;
  onSize: (size: number) => void;
}) {
  if (total <= pageSizes[0]) return null;

  function go(to: number) {
    onPage(to);
    window.scrollTo({ top: 0 });
  }

  return (
    <nav className="pager" aria-label={label}>
      <p className="sm mut" role="status">
        {(page - 1) * size + 1}–{Math.min(page * size, total)} of {total}
      </p>
      {pages > 1 && (
        <div className="nums">
          <button
            type="button"
            className="ib"
            aria-label="Previous page"
            disabled={page === 1}
            onClick={() => go(page - 1)}
          >
            <Icon name="back" size={18} />
          </button>
          {numbers(page, pages).map((n, i) =>
            n === null ? (
              <span key={`gap-${i}`} aria-hidden="true">
                …
              </span>
            ) : (
              <button
                key={n}
                type="button"
                className={n === page ? "num on" : "num"}
                aria-label={`Page ${n}`}
                aria-current={n === page ? "page" : undefined}
                onClick={() => go(n)}
              >
                {n}
              </button>
            ),
          )}
          <button
            type="button"
            className="ib"
            aria-label="Next page"
            disabled={page === pages}
            onClick={() => go(page + 1)}
          >
            <Icon name="arrow" size={18} />
          </button>
        </div>
      )}
      <label className="sm mut">
        Per page
        <select className="in" value={size} onChange={(e) => onSize(Number(e.target.value))}>
          {pageSizes.map((n) => (
            <option key={n}>{n}</option>
          ))}
        </select>
      </label>
    </nav>
  );
}
