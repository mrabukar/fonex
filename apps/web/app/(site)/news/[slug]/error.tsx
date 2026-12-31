"use client";

import { LoadFailed } from "@/components/shop/load-failed";

export default function ArticleError({ unstable_retry }: { unstable_retry: () => void }) {
  return <LoadFailed title="This article didn’t load" onRetry={() => unstable_retry()} />;
}
