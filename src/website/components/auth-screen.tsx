"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { MotionArtCard, SafetyPrismGraphic } from "@/website/components/art-showcase";
import { createClient as createSupabaseClient } from "@/lib/supabase/client";

type Mode = "signin" | "signup" | "magic";
type Status = "idle" | "busy" | "sent" | "error";

export function AuthScreen() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const supabase = useMemo(() => createSupabaseClient(), []);
  const rawNext = searchParams.get("next");
  const safeNext = rawNext && rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : "/you";

  const [mode, setMode] = useState<Mode>("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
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

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!supabase) return;
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) return;

    setStatus("busy");
    setMessage(null);

    if (mode === "signin") {
      const { error } = await supabase.auth.signInWithPassword({ email: cleanEmail, password });
      if (error) {
        setStatus("error");
        setMessage(error.message);
        return;
      }
      router.replace(safeNext);
      router.refresh();
      return;
    }

    if (mode === "signup") {
      if (password.length < 6) {
        setStatus("error");
        setMessage("Password must be at least 6 characters.");
        return;
      }
      const { data, error } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
        options: {
          data: { name: name.trim() || undefined },
          emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent("/onboarding")}`,
        },
      });
      if (error) {
        setStatus("error");
        setMessage(error.message);
        return;
      }
      if (data.session) {
        router.replace("/onboarding");
        router.refresh();
        return;
      }
      setStatus("sent");
      setMessage("Account created! Check your email to confirm, or sign in once confirmed.");
      return;
    }

    // Optional magic link flow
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
    setMessage("Magic link sent. Check your inbox (and spam folder).");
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
          <span className="meta">
            {mode === "signin" ? "DIRECT SIGN-IN" : mode === "signup" ? "CREATE ACCOUNT · 30 SECONDS" : "EMAIL MAGIC LINK"}
          </span>
          <h1 id="auth-title">
            {signedInEmail
              ? "You're signed in."
              : mode === "signup"
                ? "Join Same Page."
                : "Sign in to Same Page."}
          </h1>
          <p className="lede">
            {signedInEmail
              ? "Your account session is active. Continue to your profile, rooms, or matches."
              : mode === "signup"
                ? "Create your account with email and password — jump straight into building your profile."
                : "Sign in directly with your email and password. No waiting on email links."}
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
                <Link className="btn-ghost" href="/onboarding">Build profile</Link>
                <Link className="btn-ghost" href="/instant">Instant chat</Link>
                <button type="button" className="btn-ghost" onClick={handleSignOut}>Sign out</button>
              </div>
            </div>
          ) : (
            <>
              <div className="portal-segment" role="tablist" aria-label="Authentication method" style={{ marginBottom: 14 }}>
                <button type="button" role="tab" aria-selected={mode === "signin"} className="portal-segment-btn" aria-pressed={mode === "signin"} onClick={() => { setMode("signin"); setStatus("idle"); setMessage(null); }}>
                  Sign in
                </button>
                <button type="button" role="tab" aria-selected={mode === "signup"} className="portal-segment-btn" aria-pressed={mode === "signup"} onClick={() => { setMode("signup"); setStatus("idle"); setMessage(null); }}>
                  Create account
                </button>
                <button type="button" role="tab" aria-selected={mode === "magic"} className="portal-segment-btn" aria-pressed={mode === "magic"} onClick={() => { setMode("magic"); setStatus("idle"); setMessage(null); }}>
                  Magic link
                </button>
              </div>

              <form className="auth-form" onSubmit={handleSubmit}>
                {mode === "signup" ? (
                  <div className="field">
                    <label htmlFor="auth-name">First name</label>
                    <input
                      id="auth-name"
                      type="text"
                      autoComplete="given-name"
                      placeholder="How matches see you after reveal"
                      maxLength={40}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                    />
                  </div>
                ) : null}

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

                {mode !== "magic" ? (
                  <div className="field">
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <label htmlFor="auth-password">Password</label>
                      <button
                        type="button"
                        className="feature-link"
                        style={{ background: "none", border: 0, padding: 0, fontSize: 12, cursor: "pointer" }}
                        onClick={() => setShowPassword((v) => !v)}
                      >
                        {showPassword ? "Hide" : "Show"}
                      </button>
                    </div>
                    <input
                      id="auth-password"
                      type={showPassword ? "text" : "password"}
                      autoComplete={mode === "signup" ? "new-password" : "current-password"}
                      placeholder={mode === "signup" ? "At least 6 characters" : "Enter your password"}
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                  </div>
                ) : null}

                <button
                  className="btn"
                  type="submit"
                  disabled={!email.trim() || (mode !== "magic" && !password) || status === "busy"}
                >
                  {status === "busy"
                    ? "Please wait..."
                    : mode === "signin"
                      ? "Sign in"
                      : mode === "signup"
                        ? "Create account & continue"
                        : "Send magic link"}
                </button>

                {message ? <p className={status === "error" ? "field-error" : "field-hint"} role="status">{message}</p> : null}
              </form>
            </>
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
            badge="DIRECT ACCESS"
            caption="Sign in straight away — zero email delays."
            aspect="square"
            floatMode="drift"
          />
          <div className="panel onboarding-trust-card">
            <div className="onboarding-trust-head">
              <SafetyPrismGraphic size={36} />
              <div>
                <span className="meta">PRIVATE BY DEFAULT</span>
                <h2>Fast, secure accounts</h2>
              </div>
            </div>
            <ul className="onboarding-trust-list">
              <li>
                <strong>Direct email &amp; password</strong>
                <span className="quiet">Sign in or create your account in seconds with Supabase Auth — magic links remain optional.</span>
              </li>
              <li>
                <strong>Instant chat stays no-login</strong>
                <span className="quiet">Want to talk right now without an account? Instant chat opens in its own clean window.</span>
              </li>
            </ul>
          </div>
        </aside>
      </div>
    </section>
  );
}
