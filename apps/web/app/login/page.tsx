"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AuthFrame } from "@/components/fx/auth-frame";
import { authClient, useSession } from "@/lib/auth-client";

const home = "/admin/dashboard";

export default function LoginPage() {
  const router = useRouter();
  const { data: session, isPending } = useSession();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const isAdmin = session?.user.role === "admin";

  useEffect(() => {
    if (!isPending && isAdmin) router.replace(home);
  }, [isPending, isAdmin, router]);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const { error: signInError } = await authClient.signIn.email({ email, password });
      if (signInError) {
        setError(signInError.message ?? "That email and password don’t match.");
        return;
      }
      router.push(home);
    } catch {
      setError("Could not reach the server. Check that the API is running and try again.");
    } finally {
      setLoading(false);
    }
  }

  if (isPending || isAdmin) return null;

  return (
    <div className="fx">
      <AuthFrame
        background="#0B1226"
        orbitWidth="min(420px, 62%)"
        picture={
          <p className="disp no-m" style={{ position: "absolute", fontSize: 34 }}>
            Admin
          </p>
        }
      >
        <form
          className="stack"
          style={{ gap: 22, width: "100%", maxWidth: 400 }}
          onSubmit={onSubmit}
        >
          <h1 className="h2">Sign in to the admin</h1>
          <div className="fld">
            <label htmlFor="email">Email</label>
            <input
              id="email"
              className="in"
              type="email"
              required
              autoFocus
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div className="fld">
            <div className="row between">
              <label htmlFor="password" className="lab">
                Password
              </label>
              <Link href="/forgot-password" className="link sm">
                Forgot password?
              </Link>
            </div>
            <input
              id="password"
              className="in"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          {error && (
            <p className="hint e" role="alert">
              {error}
            </p>
          )}
          <button type="submit" className="btn pri" disabled={loading}>
            {loading ? "Signing in…" : "Sign in"}
          </button>
          <Link href="/" className="link sm" style={{ alignSelf: "center" }}>
            Back to the shop
          </Link>
        </form>
      </AuthFrame>
    </div>
  );
}
