import { z } from "zod";
import type { PaginatedResult } from "./pagination.schema";

export const enquiryListSchema = z.object({
  show: z.enum(["open", "done", "all"]).default("open"),
  q: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).max(100_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});
export type EnquiryListQuery = z.output<typeof enquiryListSchema>;

export const enquiryAnswerSchema = z.object({ answered: z.boolean() });

export type AdminEnquiry = {
  id: string;
  name: string;
  /** Messages from the old site can be without one, or have it written in any way. */
  phone: string | null;
  email: string | null;
  interest: string;
  message: string;
  createdAt: Date | string;
  answeredAt: Date | string | null;
  answeredByName: string | null;
  product: {
    id: string;
    name: string;
    priceOnRequest: boolean;
    imageUrl: string | null;
    tile: string | null;
  } | null;
};

export type AdminEnquiryList = PaginatedResult<AdminEnquiry> & {
  /** How many match the search. */
  counts: { open: number; done: number };
};
