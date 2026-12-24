"use client";

import { FormEvent, KeyboardEvent, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { MotionArtCard, SafetyPrismGraphic } from "@/website/components/art-showcase";
import { useToast } from "@/website/components/toast";
import { createClient as createSupabaseClient } from "@/lib/supabase/client";

type Mode = "signin" | "signup" | "reset";
type Status = "idle" | "busy" | "sent" | "error";

function getPasswordStrength(pw: string): { score: number; label: string; tone: "weak" | "fair" | "strong" } {
  if (!pw) return { score: 0, label: "", tone: "weak" };
  let score = 0;
  if (pw.length >= 6) score += 1;
  if (pw.length >= 10) score += 1;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score += 1;
  if (/\d/.test(pw) || /[^A-Za-z0-9]/.test(pw)) score += 1;

  if (score <= 1) return { score: 1, label: "Weak", tone: "weak" };
  if (score <= 2) return { score: 2, label: "Fair", tone: "fair" };
  return { score: Math.min(score, 4), label: score >= 4 ? "Strong" : "Good", tone: "strong" };
}

export function AuthScreen() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const prefersReducedMotion = useReducedMotion();
  const { toast } = useToast();
  const supabase = useMemo(() => createSupabaseClient(), []);

  const rawNext = searchParams.get("next");
  const safeNext = rawNext && rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : "/you";
  const initialMode: Mode = searchParams.get("mode") === "signup" ? "signup" : "signin";

  const [mode, setMode] = useState<Mode>(initialMode);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [status, setStatus] = useState<Status>("idle");
  const [message, setMessage] = useState<string | null>(null);
  const [sentEmail, setSentEmail] = useState<string | null>(null);
  const [signedInEmail, setSignedInEmail] = useState<string | null>(null);

  useEffect(() => {
    const paramMode = searchParams.get("mode");
    if (paramMode === "signup" || paramMode === "signin") {
      setMode(paramMode);
    }
  }, [searchParams]);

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

  const strength = useMemo(() => getPasswordStrength(password), [password]);
  const passwordsMismatch = mode === "signup" && confirmPassword.length > 0 && password !== confirmPassword;

  function switchMode(nextMode: Mode) {
    setMode(nextMode);
    setStatus("idle");
    setMessage(null);
    setSentEmail(null);
    setConfirmPassword("");
  }

  function handleTabKeyDown(e: KeyboardEvent<HTMLButtonElement>, current: "signin" | "signup") {
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      switchMode(current === "signin" ? "signup" : "signin");
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!supabase) return;
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) return;

    setStatus("busy");
    setMessage(null);

    if (mode === "reset") {
      const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
        redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent("/you")}`,
      });
      if (error) {
        setStatus("error");
        setMessage(error.message);
        return;
      }
      setSentEmail(cleanEmail);
      setStatus("sent");
      setMessage("Password reset link sent. Check your inbox and spam folder.");
      toast({ title: "Reset link sent", description: cleanEmail, tone: "success" });
      return;
    }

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
      if (password !== confirmPassword) {
        setStatus("error");
        setMessage("Passwords do not match.");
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
      setSentEmail(cleanEmail);
      setStatus("sent");
      setMessage("Account created! Confirm your email once, then sign in right here.");
    }
  }

  async function handleResendConfirmation() {
    if (!supabase || !sentEmail) return;
    setStatus("busy");
    setMessage(null);
    const { error } = await supabase.auth.resend({
      type: "signup",
      email: sentEmail,
      options: {
        emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent("/onboarding")}`,
      },
    });
    if (error) {
      setStatus("error");
      setMessage(error.message);
      return;
    }
    setStatus("sent");
    setMessage("Confirmation email resent. Check your inbox.");
    toast({ title: "Confirmation email resent", description: sentEmail, tone: "success" });
  }

  async function handleSignOut() {
    if (!supabase) return;
    await supabase.auth.signOut();
    setSignedInEmail(null);
    setStatus("idle");
    setMessage(null);
    setSentEmail(null);
    toast({ title: "Signed out", tone: "info" });
  }

  const activeTab: "signin" | "signup" = mode === "signup" ? "signup" : "signin";

  return (
    <section className="auth-studio-shell" aria-labelledby="auth-title">
      <div className="auth-studio-grid">
        <div className="auth-card panel">
          <div className="auth-card-head">
            <span className="meta">
              {signedInEmail
                ? "ACTIVE SESSION"
                : mode === "signup"
                  ? "CREATE ACCOUNT · 30 SECONDS"
                  : mode === "reset"
                    ? "ACCOUNT RECOVERY"
                    : "DIRECT SIGN-IN"}
            </span>
            <h1 id="auth-title">
              {signedInEmail
                ? "You're signed in."
                : mode === "signup"
                  ? "Join Same Page."
                  : mode === "reset"
                    ? "Reset your password."
                    : "Sign in to Same Page."}
            </h1>
            <p className="lede">
              {signedInEmail
                ? "Your account session is active. Continue to your profile, rooms, or matches."
                : mode === "signup"
                  ? "Create your account with email and password — jump straight into building your profile."
                  : mode === "reset"
                    ? "Enter your account email and we will send a secure one-time reset link."
                    : "Sign in directly with your email and password. No waiting on email links."}
            </p>
          </div>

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
              {mode !== "reset" ? (
                <div className="auth-mode-switch" role="tablist" aria-label="Authentication method">
                  <button
                    id="auth-tab-signin"
                    type="button"
                    role="tab"
                    aria-selected={activeTab === "signin"}
                    aria-controls="auth-panel-form"
                    className={`auth-mode-btn ${activeTab === "signin" ? "is-active" : ""}`}
                    onClick={() => switchMode("signin")}
                    onKeyDown={(e) => handleTabKeyDown(e, "signin")}
                  >
                    {activeTab === "signin" ? (
                      <motion.span
                        layoutId="auth-mode-glide"
                        className="auth-mode-glide"
                        transition={prefersReducedMotion ? { duration: 0 } : { type: "spring", stiffness: 420, damping: 34 }}
                        aria-hidden="true"
                      />
                    ) : null}
                    <span>Sign in</span>
                  </button>
                  <button
                    id="auth-tab-signup"
                    type="button"
                    role="tab"
                    aria-selected={activeTab === "signup"}
                    aria-controls="auth-panel-form"
                    className={`auth-mode-btn ${activeTab === "signup" ? "is-active" : ""}`}
                    onClick={() => switchMode("signup")}
                    onKeyDown={(e) => handleTabKeyDown(e, "signup")}
                  >
                    {activeTab === "signup" ? (
                      <motion.span
                        layoutId="auth-mode-glide"
                        className="auth-mode-glide"
                        transition={prefersReducedMotion ? { duration: 0 } : { type: "spring", stiffness: 420, damping: 34 }}
                        aria-hidden="true"
                      />
                    ) : null}
                    <span>Create account</span>
                  </button>
                </div>
              ) : null}

              {status === "sent" && sentEmail ? (
                <div className="auth-sent-banner" role="status">
                  <small>{mode === "signup" ? "CONFIRMATION SENT" : "RESET LINK SENT"}</small>
                  <strong>{sentEmail}</strong>
                  {message ? <p className="quiet" style={{ margin: "4px 0 0", fontSize: 13 }}>{message}</p> : null}
                  <div className="auth-otp-actions" style={{ marginTop: 10 }}>
                    {mode === "signup" ? (
                      <button type="button" className="btn-ghost" onClick={handleResendConfirmation}>
                        Resend email
                      </button>
                    ) : null}
                    <button type="button" className="btn" onClick={() => switchMode("signin")}>
                      Back to sign in
                    </button>
                  </div>
                </div>
              ) : (
                <AnimatePresence mode="wait" initial={false}>
                  <motion.form
                    id="auth-panel-form"
                    role={mode !== "reset" ? "tabpanel" : undefined}
                    aria-labelledby={mode !== "reset" ? `auth-tab-${activeTab}` : undefined}
                    key={mode}
                    className="auth-form"
                    onSubmit={handleSubmit}
                    initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={prefersReducedMotion ? undefined : { opacity: 0, y: -6 }}
                    transition={{ duration: prefersReducedMotion ? 0 : 0.2, ease: [0.22, 1, 0.36, 1] }}
                  >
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

                    {mode !== "reset" ? (
                      <div className="field">
                        <div className="auth-field-row">
                          <label htmlFor="auth-password">Password</label>
                          {mode === "signin" ? (
                            <button
                              type="button"
                              className="auth-inline-link"
                              onClick={() => switchMode("reset")}
                            >
                              Forgot password?
                            </button>
                          ) : null}
                        </div>
                        <div className="auth-pw-wrap">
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
                          <button
                            type="button"
                            className="auth-pw-toggle"
                            aria-pressed={showPassword}
                            aria-label={showPassword ? "Hide password" : "Show password"}
                            onClick={() => setShowPassword((v) => !v)}
                          >
                            {showPassword ? "Hide" : "Show"}
                          </button>
                        </div>

                        {mode === "signup" && password.length > 0 ? (
                          <div className="auth-pw-strength" aria-live="polite">
                            <div className="auth-pw-bars" aria-hidden="true">
                              {[1, 2, 3, 4].map((step) => (
                                <span
                                  key={step}
                                  className={`auth-pw-bar ${strength.score >= step ? `is-${strength.tone}` : ""}`}
                                />
                              ))}
                            </div>
                            <span className={`auth-pw-label is-${strength.tone}`}>{strength.label}</span>
                          </div>
                        ) : null}
                      </div>
                    ) : null}

                    {mode === "signup" ? (
                      <div className="field">
                        <label htmlFor="auth-password-confirm">Confirm password</label>
                        <input
                          id="auth-password-confirm"
                          type={showPassword ? "text" : "password"}
                          autoComplete="new-password"
                          placeholder="Re-enter your password"
                          required
                          minLength={6}
                          aria-invalid={passwordsMismatch}
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                        />
                        {passwordsMismatch ? (
                          <span className="field-error" role="alert">Passwords do not match yet.</span>
                        ) : null}
                      </div>
                    ) : null}

                    <div className="auth-submit-row">
                      <button
                        className="btn auth-submit-btn"
                        type="submit"
                        disabled={
                          !email.trim() ||
                          status === "busy" ||
                          (mode !== "reset" && !password) ||
                          (mode === "signup" && (password.length < 6 || password !== confirmPassword))
                        }
                      >
                        {status === "busy"
                          ? "Please wait..."
                          : mode === "signin"
                            ? "Sign in"
                            : mode === "reset"
                              ? "Send reset link"
                              : "Create account & continue"}
                      </button>

                      {mode === "reset" ? (
                        <button
                          type="button"
                          className="btn-ghost"
                          onClick={() => switchMode("signin")}
                        >
                          Back to sign in
                        </button>
                      ) : null}
                    </div>

                    {message && status === "error" ? (
                      <p className="field-error" role="alert">{message}</p>
                    ) : message ? (
                      <p className="field-hint" role="status">{message}</p>
                    ) : null}
                  </motion.form>
                </AnimatePresence>
              )}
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
                <span className="quiet">Sign in or create your account in seconds with Supabase Auth.</span>
              </li>
              <li>
                <strong>30-second profile setup</strong>
                <span className="quiet">Pick your city, interests, and 4+ photos after creating your account.</span>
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
