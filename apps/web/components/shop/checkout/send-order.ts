import type { OrderProblem, orderSchema, PlacedOrder } from "@fonex/shared";
import type { z } from "zod";
import { ApiError, apiClient } from "@/lib/api-client";

type Body = Omit<z.input<typeof orderSchema>, "clientKey">;

let last = { content: "", key: "" };

/**
 * One key for the same order, so trying again after a lost connection can't order twice.
 * An order that was changed in between gets a new one.
 */
function keyFor(body: Body) {
  const content = JSON.stringify(body);
  if (last.content !== content) last = { content, key: newKey() };
  return last.key;
}

/** crypto.randomUUID is missing on pages without https, such as a phone testing over Wi-Fi. */
function newKey() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20),
  ].join("-");
}

type Result = { order: PlacedOrder } | { problem: OrderProblem } | { failed: string };

export async function sendOrder(body: Body): Promise<Result> {
  try {
    const order = await apiClient.post<PlacedOrder>("/api/orders", {
      ...body,
      clientKey: keyFor(body),
    });
    last = { content: "", key: "" };
    return { order };
  } catch (err) {
    const error = err instanceof ApiError ? err : null;
    if (error?.status === 409) return { problem: error.body as OrderProblem };
    if (error?.status === 429 || error?.status === 400) return { failed: error.message };
    return {
      failed:
        "We couldn’t reach Fonex. Nothing you typed is lost. Check your connection and try again.",
    };
  }
}
