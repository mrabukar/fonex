"use client";

import { useRouter } from "next/navigation";

/** Shown when the API didn't answer. */
export function LoadFailed({
  title,
  text = "Check your connection and try again.",
  onRetry,
}: {
  title: string;
  text?: string;
  onRetry?: () => void;
}) {
  const router = useRouter();
  return (
    <div className="wrap empty" style={{ paddingBlock: 96 }} role="alert">
      <h1 className="h2">{title}</h1>
      <p className="mut">{text}</p>
      <button type="button" className="btn pri" onClick={onRetry ?? (() => router.refresh())}>
        Try again
      </button>
    </div>
  );
}
