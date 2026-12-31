"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ChangePasswordDialog } from "@/components/admin/change-password-dialog";
import { ConsoleNav } from "@/components/console/console-nav";
import { signOut, useSession } from "@/lib/auth-client";

/** The sign-in here is the real one. Only the data inside the admin is mocked. */
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { data: session, isPending } = useSession();
  const [changePasswordOpen, setChangePasswordOpen] = useState(false);

  useEffect(() => {
    if (!isPending && !session) router.replace("/login");
  }, [isPending, session, router]);

  if (isPending || !session) return null;

  async function leave() {
    await signOut();
    router.replace("/login");
  }

  if (session.user.role !== "admin") {
    return (
      <div className="fx">
        <main className="wrap empty" style={{ paddingBlock: 120 }}>
          <h1 className="h2">This account can’t open the admin</h1>
          <p className="mut">Signed in as {session.user.email}</p>
          <button type="button" className="btn pri" onClick={leave}>
            Sign out
          </button>
        </main>
      </div>
    );
  }

  return (
    <div className="fx ad">
      <ConsoleNav
        name={session.user.name}
        email={session.user.email}
        onChangePassword={() => setChangePasswordOpen(true)}
        onSignOut={leave}
      />
      <main className="am" key={pathname}>
        {children}
      </main>
      <ChangePasswordDialog open={changePasswordOpen} onOpenChange={setChangePasswordOpen} />
    </div>
  );
}
