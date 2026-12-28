import { cache } from "react";
import { connection } from "next/server";
import type { NewsItem, NewsPage, PaginatedResult } from "@fonex/shared";
import { ApiError, apiClient, buildQueryString } from "./api-client";

const PER_PAGE = 12;

/** One page of published articles, newest first. Null when they didn't load. */
export async function loadNews(page = 1, search = ""): Promise<PaginatedResult<NewsItem> | null> {
  await connection();
  try {
    return await apiClient.get<PaginatedResult<NewsItem>>(
      `/api/news${buildQueryString({ page, pageSize: PER_PAGE, search })}`,
    );
  } catch (err) {
    console.error("The news didn't load", err);
    return null;
  }
}

/** One article, or null when visitors can't see it. Shared by the page and its title. */
export const loadArticle = cache(async (slug: string) => {
  try {
    return await apiClient.get<NewsPage>(`/api/news/${encodeURIComponent(slug)}`);
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) return null;
    throw err;
  }
});
