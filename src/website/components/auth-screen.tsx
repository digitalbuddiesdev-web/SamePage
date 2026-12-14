"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { MotionArtCard, SafetyPrismGraphic } from "@/website/components/art-showcase";
import { createClient as createSupabaseClient } from "@/lib/supabase/client";

type Status = "idle" | "sending" | "sent" | "error";

export function AuthScreen() {
  const searchParams = useSearchParams();
  const supabase = useMemo(() => createSupabaseClient(), []);
  const rawNext = searchParams.get("next");
  const safeNext = rawNext && rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : "/you";

  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [message, setMessage] = useState<string | null>(null);
  const [signedInEmail, setSignedInEmail] = useState<string | null>(null);

  useEffect(() => {
    if (!supabase) return;
    void supabase.auth.getSession().then(({ data }) => {
      setSignedInEmail(data.session?.user.email ?? null);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      setSignedInEmail(session?.user.email ?? null);
    });
    return () => sub.subscription.unsubscribe();
  }, [supabase]);

  async function handleSignIn(e: FormEvent) {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !supabase) return;
    setStatus("sending");
    setMessage(null);
    const origin = window.location.origin;
    const { error } = await supabase.auth.signInWithOtp({
      email: cleanEmail,
      options: { emailRedirectTo: `${origin}/auth/callback?next=${encodeURIComponent(safeNext)}` },
    });
    if (error) {
      setStatus("error");
      setMessage(error.message);
      return;
    }
    setStatus("sent");
    setMessage("Magic link sent. Check your email to sign in.");
  }

  async function handleSignOut() {
    if (!supabase) return;
    await supabase.auth.signOut();
    setSignedInEmail(null);
    setStatus("idle");
    setMessage(null);
  }

  return (
    <section className="auth-studio-shell" aria-labelledby="auth-title">
      <div className="auth-studio-grid">
        <div className="auth-card panel">
          <span className="meta">SECURE SIGN-IN · MAGIC LINK</span>
          <h1 id="auth-title">{signedInEmail ? "You're signed in." : "Sign in to Same Page."}</h1>
          <p className="lede">
            {signedInEmail
              ? "Your account session is active. Continue to your profile, rooms, or matches."
              : "Enter your email and we’ll send a secure magic link. No password, no fake local session."}
          </p>

          {!supabase ? (
            <p className="field-error" role="alert">Sign-in is unavailable (Supabase is not configured).</p>
          ) : signedInEmail ? (
            <div className="auth-signed-in-box">
              <div className="auth-user-pill">
                <span className="live-dot" aria-hidden="true" />
                <strong>{signedInEmail}</strong>
              </div>
              <div className="actions">
                <Link className="btn" href={safeNext}>Continue</Link>
                <Link className="btn-ghost" href="/you">Your profile</Link>
                <Link className="btn-ghost" href="/instant">Instant chat (no login)</Link>
                <button type="button" className="btn-ghost" onClick={handleSignOut}>Sign out</button>
              </div>
            </div>
          ) : (
            <form className="auth-form" onSubmit={handleSignIn}>
              <div className="field">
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
              </div>
              <button className="btn" type="submit" disabled={!email.trim() || status === "sending"}>
                {status === "sending" ? "Sending magic link..." : "Email me a magic link"}
              </button>
              {message ? <p className={status === "error" ? "field-error" : "field-hint"} role="status">{message}</p> : null}
              {status === "sent" ? (
                <button type="button" className="btn-ghost" onClick={handleSignIn}>Resend link</button>
              ) : null}
            </form>
          )}

          <div className="auth-card-foot">
            <Link className="feature-link" href="/">&larr; Back to Same Page</Link>
            <Link className="feature-link" href="/instant">Or chat anonymously without signing in &rarr;</Link>
          </div>
        </div>

        <aside className="auth-aside" aria-label="Sign-in highlights">
          <MotionArtCard
            src="/art/human-wavelength.jpg"
            alt="3D stylized person with headphones and chai cup surrounded by glowing floating shapes"
            badge="REAL ACCOUNT"
            caption="A real session for real rooms and matches."
            aspect="square"
            floatMode="drift"
          />
          <div className="panel onboarding-trust-card">
            <div className="onboarding-trust-head">
              <SafetyPrismGraphic size={36} />
              <div>
                <span className="meta">PRIVATE BY DEFAULT</span>
                <h2>One secure sign-in</h2>
              </div>
            </div>
            <ul className="onboarding-trust-list">
              <li>
                <strong>Magic link, no password</strong>
                <span className="quiet">We email you a secure sign-in link. Your account session is handled by Supabase Auth.</span>
              </li>
              <li>
                <strong>Instant chat stays no-login</strong>
                <span className="quiet">Want to talk right now without an account? Instant chat remains separate and anonymous.</span>
              </li>
            </ul>
          </div>
        </aside>
      </div>
    </section>
  );
}
