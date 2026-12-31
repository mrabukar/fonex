"use client";

import { LoadFailed } from "@/components/shop/load-failed";

export default function ProductError({ unstable_retry }: { unstable_retry: () => void }) {
  return <LoadFailed title="This product didn’t load" onRetry={() => unstable_retry()} />;
}
