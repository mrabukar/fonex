"use client";

import { useSyncExternalStore } from "react";
import { toast } from "sonner";

const never = () => () => {};

export function ArticleShare({ title }: { title: string }) {
  // The page's own address, which only the browser knows.
  const url = useSyncExternalStore(
    never,
    () => location.origin + location.pathname,
    () => "",
  );

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Link copied");
    } catch {
      toast.error("The link wasn’t copied. Copy it from the address bar.");
    }
  }

  return (
    <div className="art-share">
      <b>Share</b>
      <a
        className="link"
        href={`https://wa.me/?text=${encodeURIComponent(`${title}\n${url}`)}`}
        target="_blank"
        rel="noopener noreferrer"
      >
        WhatsApp
      </a>
      <button type="button" className="link" onClick={copy}>
        Copy link
      </button>
    </div>
  );
}
