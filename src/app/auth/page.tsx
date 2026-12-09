"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function AuthPage() {
  const searchParams = useSearchParams();
  const next = searchParams.get("next");
  const callbackError = searchParams.get("error");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(callbackError ? "Sign-in link was invalid or expired. Please try again." : null);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(null); setMessage(null);
    const supabase = createClient();
    if (!supabase) { setError("Authentication is not configured for this environment."); return; }
    const redirectTo = new URL("/auth/callback", window.location.origin);
    if (next && next.startsWith("/") && !next.startsWith("//")) redirectTo.searchParams.set("next", next);
    const { error: signInError } = await supabase.auth.signInWithOtp({ email: email.trim(), options: { emailRedirectTo: redirectTo.toString() } });
    if (signInError) setError(signInError.message); else setMessage("Check your inbox for a secure sign-in link.");
  }
  return (
    <section className="auth-page panel" aria-labelledby="auth-title">
      <span className="meta">ACCOUNT &amp; SYNC</span>
      <h1 id="auth-title">Come back to the room.</h1>
      <p className="lede">
        Use your email to keep your profile, matches, wavelength picks, and safety choices synced across devices.
      </p>
      <form className="auth-form" onSubmit={submit}>
        <label htmlFor="auth-email">Email</label>
        <input
          id="auth-email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <button className="btn" type="submit">
          Send sign-in link
        </button>
        {message ? <p className="quiet" role="status">{message}</p> : null}
        {error ? <p className="error" role="alert">{error}</p> : null}
      </form>
      <Link className="feature-link" href="/">
        &larr; Back to Same Page
      </Link>
    </section>
  );
}
