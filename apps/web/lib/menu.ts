import { connection } from "next/server";
import type { NewsItem, PaginatedResult } from "@fonex/shared";
import { apiClient } from "./api-client";
import type { Partner } from "./types";

export type MenuPartner = Pick<Partner, "id" | "name" | "type" | "logoUrl">;
export type Menu = {
  /** The newest four articles. */
  news: NewsItem[];
  partners: MenuPartner[];
};

/** What the site menu shows besides products. A part that doesn't load is left out. */
export async function loadMenu(): Promise<Menu> {
  await connection();
  const list = async <T>(path: string) => {
    try {
      return (await apiClient.get<PaginatedResult<T>>(path)).data;
    } catch (err) {
      console.error(`The menu didn't load ${path}`, err);
      return [];
    }
  };
  const [news, partners] = await Promise.all([
    list<NewsItem>("/api/news?pageSize=4"),
    list<Partner>("/api/partners?pageSize=8"),
  ]);
  return {
    news,
    partners: partners.map(({ id, name, type, logoUrl }) => ({ id, name, type, logoUrl })),
  };
}
