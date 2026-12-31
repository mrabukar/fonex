import type { Metadata } from "next";
import { AccountNav } from "@/components/shop/account/account-nav";

export const metadata: Metadata = { title: "Your account" };

export default function AccountLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="wrap" style={{ paddingBlock: "44px 72px" }}>
      <h1 className="h1" style={{ marginBottom: 32 }}>
        Your account
      </h1>
      <div className="acct">
        <AccountNav />
        <div style={{ minWidth: 0 }}>{children}</div>
      </div>
    </div>
  );
}
