"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AuthFrame } from "@/components/fx/auth-frame";
import { notConnected } from "@/components/fx/not-connected";
import { Pic } from "@/components/fx/pic";
import { updateShopper } from "@/lib/mock/stores";

/** Mock: any details open the sample account. The password is never read or kept. */
export function SignInPage() {
  const router = useRouter();
  const [creating, setCreating] = useState(false);

  return (
    <AuthFrame
      background="#12144F"
      orbitWidth="min(560px, 82%)"
      picture={
        <>
          <Pic
            src="/shop/a17-white.webp"
            alt="KXD A17 Plus in white"
            eager
            className="no-m"
            style={{ height: "62%", maxHeight: 480, position: "relative" }}
          />
          <Pic src="/shop/a17-white.webp" eager className="only-m mshot" />
        </>
      }
    >
      <form
        className="stack"
        style={{ gap: 22, width: "100%", maxWidth: 440 }}
        onSubmit={(e) => {
          e.preventDefault();
          const name = String(new FormData(e.currentTarget).get("name") ?? "").trim();
          if (creating && name) updateShopper({ name });
          router.push("/account");
        }}
      >
        <h1 className="h2">{creating ? "Create your account" : "Welcome back"}</h1>
        <div className="seg" role="group" aria-label="Sign in or create an account">
          <button
            type="button"
            className={creating ? undefined : "on"}
            aria-pressed={!creating}
            onClick={() => setCreating(false)}
          >
            Sign in
          </button>
          <button
            type="button"
            className={creating ? "on" : undefined}
            aria-pressed={creating}
            onClick={() => setCreating(true)}
          >
            Create account
          </button>
        </div>
        {creating && (
          <div className="fld">
            <label htmlFor="name">Full name</label>
            <input id="name" name="name" className="in" autoComplete="name" required />
          </div>
        )}
        <div className="fld">
          <label htmlFor="login">Phone number or email</label>
          <input id="login" className="in" autoComplete="username" required />
        </div>
        <div className="fld">
          <div className="row between">
            <label htmlFor="password" className="lab">
              Password
            </label>
            {!creating && (
              <button
                type="button"
                className="link sm"
                onClick={() => notConnected("Password reset")}
              >
                Forgot password?
              </button>
            )}
          </div>
          <input
            id="password"
            className="in"
            type="password"
            autoComplete={creating ? "new-password" : "current-password"}
            required
          />
        </div>
        <button type="submit" className="btn pri">
          {creating ? "Create account" : "Sign in"}
        </button>
        <p className="sm mut" style={{ textAlign: "center" }}>
          You can also{" "}
          <Link className="link" href="/checkout">
            check out as a guest
          </Link>
          .
        </p>
      </form>
    </AuthFrame>
  );
}
