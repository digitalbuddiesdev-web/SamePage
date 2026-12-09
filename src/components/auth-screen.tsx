"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { MotionArtCard, SafetyPrismGraphic } from "@/components/art-showcase";
import { useStore } from "@/lib/store";

const DIRECT_AUTH_KEY = "same_page_direct_user";

export function AuthScreen() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { state, saveProfile, deletePreview } = useStore();

  const rawNext = searchParams.get("next");
  const safeNext = rawNext && rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : null;

  const [signedInEmail, setSignedInEmail] = useState<string | null>(null);
  const [email, setEmail] = useState(state.profile?.email ?? "");
  const [name, setName] = useState(state.profile?.name ?? "");

  useEffect(() => {
    try {
      const saved = localStorage.getItem(DIRECT_AUTH_KEY);
      if (saved) setSignedInEmail(saved);
      else if (state.profile?.email) setSignedInEmail(state.profile.email);
    } catch {
      // Ignore storage read errors
    }
  }, [state.profile?.email]);

  function finishDestination() {
    if (safeNext) return safeNext;
    return state.profile ? "/you" : "/onboarding";
  }

  function handleDirectSignIn(e: FormEvent) {
    e.preventDefault();
    const cleanEmail = email.trim();
    if (!cleanEmail) return;

    try {
      localStorage.setItem(DIRECT_AUTH_KEY, cleanEmail);
      window.dispatchEvent(new Event("same-page-auth-change"));
    } catch {
      // Ignore storage write errors
    }

    if (state.profile) {
      saveProfile({
        ...state.profile,
        email: cleanEmail,
        name: name.trim() || state.profile.name,
      });
    } else if (name.trim()) {
      saveProfile({
        email: cleanEmail,
        dateOfBirth: "1999-01-01",
        name: name.trim(),
        gender: "Woman",
        seeking: ["Man", "Woman", "Nonbinary"],
        ageMin: 21,
        ageMax: 35,
        intention: "Open to either",
        city: "Bengaluru",
        interests: ["Night walks", "Coffee"],
        bio: "Here for unhurried 9:00 PM conversations.",
        photos: [],
      });
    }

    setSignedInEmail(cleanEmail);
    router.push(finishDestination());
  }

  function handleSignOut() {
    try {
      localStorage.removeItem(DIRECT_AUTH_KEY);
      window.dispatchEvent(new Event("same-page-auth-change"));
    } catch {
      // Ignore storage errors
    }
    setSignedInEmail(null);
  }

  return (
    <section className="auth-studio-shell" aria-labelledby="auth-title">
      <div className="auth-studio-grid">
        <div className="auth-card panel">
          <span className="meta">DIRECT SIGN-IN · NO VERIFICATION DELAY</span>
          <h1 id="auth-title">
            {signedInEmail ? "You're signed in." : "Sign in directly."}
          </h1>
          <p className="lede">
            {signedInEmail
              ? "Your direct session is active. Jump straight into your Bento profile, Discover, or 9:00 PM room."
              : "Enter your email and optional display name to sign in immediately—no verification emails or passwords needed while we build."}
          </p>

          {signedInEmail ? (
            <div className="auth-signed-in-box">
              <div className="auth-user-pill">
                <span className="live-dot" aria-hidden="true" />
                <strong>{signedInEmail}</strong>
              </div>
              <div className="actions">
                <Link className="btn" href={finishDestination()}>
                  {state.profile ? "Open Bento Profile →" : "Create Profile →"}
                </Link>
                <Link className="btn-ghost" href="/instant">
                  Instant Chat
                </Link>
                <button type="button" className="btn-ghost" onClick={handleSignOut}>
                  Sign out
                </button>
                <button
                  type="button"
                  className="btn-danger"
                  onClick={() => {
                    handleSignOut();
                    deletePreview();
                  }}
                >
                  Reset local session
                </button>
              </div>
            </div>
          ) : (
            <form className="auth-form" onSubmit={handleDirectSignIn}>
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
              <div className="field">
                <label htmlFor="auth-name">First name (optional)</label>
                <input
                  id="auth-name"
                  type="text"
                  autoComplete="given-name"
                  placeholder="e.g. Aarav or Kavya"
                  maxLength={60}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
              <button className="btn" type="submit" disabled={!email.trim()}>
                Continue directly &rarr;
              </button>
            </form>
          )}

          <div className="auth-card-foot">
            <Link className="feature-link" href="/">
              &larr; Back to Same Page
            </Link>
            <Link className="feature-link" href="/instant">
              Or chat anonymously without signing in &rarr;
            </Link>
          </div>
        </div>

        <aside className="auth-aside" aria-label="Direct login highlights">
          <MotionArtCard
            src="/art/human-wavelength.jpg"
            alt="3D stylized person with headphones and chai cup surrounded by glowing floating shapes"
            badge="INSTANT ACCESS"
            caption="Jump right in with zero friction."
            aspect="square"
            floatMode="drift"
          />
          <div className="panel onboarding-trust-card">
            <div className="onboarding-trust-head">
              <SafetyPrismGraphic size={36} />
              <div>
                <span className="meta">BUILD-PHASE ACCESS</span>
                <h2>Direct login active</h2>
              </div>
            </div>
            <ul className="onboarding-trust-list">
              <li>
                <strong>No OTP or email wait</strong>
                <span className="quiet">Sign in immediately with one click to test profiles, swipes, and matches.</span>
              </li>
              <li>
                <strong>Omegle-style chat anytime</strong>
                <span className="quiet">Visit Instant Chat if you want to pair with strangers with zero sign-in at all.</span>
              </li>
            </ul>
          </div>
        </aside>
      </div>
    </section>
  );
}
