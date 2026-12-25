import { ApiError } from "@/lib/api-client";

/** The API explains what it refuses. When it breaks or can't be reached, its message helps nobody. */
export const messageOf = (err: unknown, fallback: string) =>
  err instanceof ApiError && err.status < 500 ? err.message : fallback;
