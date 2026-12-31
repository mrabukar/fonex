import type { Metadata } from "next";
import { SignInPage } from "@/components/shop/account/sign-in-page";

export const metadata: Metadata = { title: "Sign in" };

export default function Page() {
  return (
    <div className="fx">
      <SignInPage />
    </div>
  );
}
