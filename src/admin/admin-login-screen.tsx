"use client";

import Link from "next/link";
import { FormEvent, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient as createSupabaseClient } from "@/lib/supabase/client";

export function AdminLoginScreen() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const supabase = useMemo(() => createSupabaseClient(), []);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(
    searchParams.get("error") === "not_admin" ? "This account does not have admin access." : null,
  );

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!supabase) return;
    setBusy(true); setError(null);
    const { data, error: signInError } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });
    if (signInError || !data.user) {
      setBusy(false);
      setError(signInError?.message ?? "Sign in failed.");
      return;
    }
    const { data: profile } = await supabase.from("profiles").select("is_admin").eq("id", data.user.id).maybeSingle();
    if (!profile?.is_admin) {
      await supabase.auth.signOut();
      setBusy(false);
      setError("This account does not have admin access.");
      return;
    }
    const next = searchParams.get("next");
    router.replace(next && next.startsWith("/admin") ? next : "/admin");
    router.refresh();
  }

  return (
    <main className="admin-login-shell">
      <div className="admin-login-card">
        <div className="admin-login-top">
          <div className="admin-login-mark" aria-hidden="true">SP</div>
          <span className="admin-sec-pill">Protected · RLS enforced</span>
        </div>
        <p className="admin-eyebrow">Same Page / Admin workspace</p>
        <h1 className="admin-title">Sign in</h1>
        <p className="admin-login-sub">Use your admin account to manage themes, sharded room capacity, moderation reports, and users.</p>

        {!supabase ? (
          <div className="admin-notice is-error" role="alert">Supabase is not configured for this environment.</div>
        ) : (
          <form className="admin-form admin-login-form" onSubmit={onSubmit}>
            <label className="admin-field">
              <span>Email</span>
              <input
                type="email"
                autoComplete="username"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@samepage.club"
              />
            </label>
            <div className="admin-field">
              <div className="admin-field-label-row">
                <label htmlFor="admin-password">Password</label>
                <button
                  type="button"
                  className="admin-link-btn"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-pressed={showPassword}
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>
              <input
                id="admin-password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
              />
            </div>
            {error ? <div className="admin-notice is-error" role="status" aria-live="polite">{error}</div> : null}
            <button className="admin-btn admin-btn-full" type="submit" disabled={busy || !email.trim() || !password}>
              {busy ? "Signing in..." : "Sign in to admin"}
            </button>
          </form>
        )}
        <div className="admin-login-foot-row">
          <Link href="/" className="admin-back-site">&larr; Back to Same Page</Link>
          <span className="admin-login-foot">Admin accounts only</span>
        </div>
      </div>
    </main>
  );
}
