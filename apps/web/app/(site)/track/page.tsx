import type { Metadata } from "next";
import { Suspense } from "react";
import { TrackPage } from "@/components/shop/account/track-page";

export const metadata: Metadata = { title: "Track an order" };

export default function Page() {
  return (
    <Suspense fallback={<div style={{ minHeight: "80vh" }} />}>
      <TrackPage />
    </Suspense>
  );
}
