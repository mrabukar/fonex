import type { Metadata } from "next";
import { Suspense } from "react";
import { ContactPage } from "@/components/shop/content/contact-page";

export const metadata: Metadata = {
  title: "Contact",
  description: "Call, email or write to Fonex in Mogadishu.",
};

export default function Page() {
  return (
    <Suspense fallback={<div style={{ minHeight: "80vh" }} />}>
      <ContactPage />
    </Suspense>
  );
}
