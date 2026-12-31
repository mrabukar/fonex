import { z } from "zod";
import type { PaginatedResult } from "./pagination.schema";

export const newsStatusValues = ["draft", "published"] as const;

/** The words in an article, without its HTML. */
export const articleText = (html: string) =>
  html
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .trim();

/** How long an article takes to read, at 200 words a minute. */
export const readingMinutes = (html: string) =>
  Math.max(1, Math.round(articleText(html).split(/\s+/).length / 200));

export const articleSchema = z
  .object({
    title: z.string().trim().min(1, "Add a title first").max(150, "Use 150 characters or fewer"),
    summary: z
      .string()
      .trim()
      .max(300, "Use 300 characters or fewer")
      .transform((text) => text || null)
      .nullable(),
    /** HTML from the editor. The API cleans it before saving. */
    body: z.string().max(50_000, "This article is too long"),
    imageUrl: z.string().min(1).max(500).nullable(),
    published: z.boolean(),
  })
  .refine((article) => !article.published || articleText(article.body), {
    path: ["body"],
    message: "Write the article before publishing it",
  });
export type ArticleInput = z.output<typeof articleSchema>;

export const articleListSchema = z.object({
  show: z.enum(["all", "published", "draft"]).default("all"),
  q: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).max(100_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});
export type ArticleListQuery = z.output<typeof articleListSchema>;

export type ArticleRow = {
  id: string;
  slug: string;
  title: string;
  summary: string | null;
  imageUrl: string | null;
  published: boolean;
  /** When it was first published. It stays after the article is taken down. */
  publishedAt: Date | string | null;
};
export type AdminArticle = ArticleRow & { body: string };

export type AdminArticleList = PaginatedResult<ArticleRow> & {
  /** How many match the search. */
  counts: { published: number; draft: number };
};

/** What visitors get. Drafts never reach them. */
export type NewsItem = Omit<ArticleRow, "id" | "published"> & { minutes: number };
export type NewsPage = NewsItem & { body: string };
