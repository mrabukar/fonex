"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";

export const pageSizes = [20, 50, 100];

/** Changes the address without loading the page again. An empty value is left out of it. */
function setAddress(changes: Record<string, string>) {
  const next = new URLSearchParams(window.location.search);
  for (const [key, value] of Object.entries(changes))
    if (value) next.set(key, value);
    else next.delete(key);
  const query = next.toString();
  window.history.replaceState(null, "", query ? `?${query}` : window.location.pathname);
}

/** The search, sorting and page of an admin list. The address keeps them, so Back returns to the same place. */
export function useListView() {
  const params = useSearchParams();
  const asked = params.get("q") ?? "";
  const [q, setQ] = useState(asked);
  const [sent, setSent] = useState(asked);
  const [seen, setSeen] = useState(asked);
  if (asked !== seen) {
    setSeen(asked);
    // Someone followed a link. It isn't just the typing arriving in the address.
    if (asked !== sent) setQ(asked);
  }

  useEffect(() => {
    if (q === asked) return;
    // Browsers limit how often the address can change, so wait for a pause in the typing.
    const timer = setTimeout(() => {
      setSent(q);
      setAddress({ q, page: "" });
    }, 300);
    return () => clearTimeout(timer);
  }, [q, asked]);

  const size = Number(params.get("size"));
  return {
    q,
    setQ,
    params,
    /** "price", or "-price" for the other way round. Empty for the usual order. */
    sort: params.get("sort") ?? "",
    page: q === asked ? Math.max(1, Math.floor(Number(params.get("page"))) || 1) : 1,
    size: pageSizes.includes(size) ? size : pageSizes[0],
    /** Anything that changes which rows are listed starts again at page 1. */
    set: (changes: Record<string, string>) => setAddress({ page: "", ...changes }),
  };
}

/** The rows of one page. A page that no longer exists becomes the last one. */
export function pageOf<T>(rows: T[], page: number, size: number) {
  const pages = Math.max(1, Math.ceil(rows.length / size));
  const at = Math.min(page, pages);
  return { page: at, pages, rows: rows.slice((at - 1) * size, at * size) };
}
