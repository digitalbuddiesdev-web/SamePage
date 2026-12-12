"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { ScrollReveal } from "@/components/scroll-reveal";
import { isSoundMuted, setSoundMuted } from "@/lib/sound";
import { useStore } from "@/lib/store";

function BrandMark() {
  return <Image className="brand-mark" src="/brand/same-page-mark.svg" width={32} height={32} alt="" priority />;
}

function NavIcon({ kind }: { kind: "home" | "mystery" | "matches" | "profile" }) {
  if (kind === "mystery") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="7" />
        <circle cx="12" cy="12" r="2.2" />
      </svg>
    );
  }
  if (kind === "matches") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M8.5 4.8c-2.2 0-4 1.8-4 4 0 3 4.6 6.4 7.5 8.1 2.9-1.7 7.5-5.1 7.5-8.1 0-2.2-1.8-4-4-4-1.5 0-2.8.8-3.5 2-0.7-1.2-2-2-3.5-2Z" />
      </svg>
    );
  }
  if (kind === "profile") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="8" r="3.3" />
        <path d="M5.5 20c.5-3.5 2.8-5.4 6.5-5.4s6 1.9 6.5 5.4" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M5 19V11a7 7 0 0 1 14 0v8M3.5 19h17" />
      <path d="M9 19v-4h6v4" />
    </svg>
  );
}

function isCurrent(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function Shell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { ready, state } = useStore();
  const eventMode = pathname === "/waiting" || pathname === "/room" || pathname === "/reveal";
  const adminMode = pathname === "/admin";
  const matchCount = state.matches.filter((m) => !m.blocked).length;
  const phase = state.night.phase;
  const [muted, setMuted] = useState(false);

  useEffect(() => {
    setMuted(isSoundMuted());
    const sync = () => setMuted(isSoundMuted());
    window.addEventListener("same-page-sound-change", sync);
    return () => window.removeEventListener("same-page-sound-change", sync);
  }, []);

  const mysteryHref =
    phase === "waiting" ? "/waiting" :
    phase === "room" ? "/room" :
    phase === "reveal" || phase === "closed" || phase === "matched" ? "/reveal" :
    "/wavelength";

  const mysteryActive = pathname === "/waiting" || pathname === "/room" || pathname === "/reveal" || pathname === "/wavelength";
  const eventLive = phase === "waiting" || phase === "room" || phase === "reveal" || state.doorOverride === "open";

  const mobileLinks = [
    { href: "/", label: "Home", kind: "home" as const, active: pathname === "/" },
    { href: mysteryHref, label: eventLive ? "Room" : "Deck", kind: "mystery" as const, active: mysteryActive, emphasis: eventLive },
    { href: "/matches", label: "Matches", kind: "matches" as const, active: isCurrent(pathname, "/matches") },
    { href: "/you", label: "Profile", kind: "profile" as const, active: isCurrent(pathname, "/you") },
  ];

  const desktopLinks = [
    { href: "/", label: "Home", active: pathname === "/" },
    { href: "/instant", label: "Instant Chat", active: isCurrent(pathname, "/instant") },
    { href: "/discover", label: "Discover", active: isCurrent(pathname, "/discover") },
    { href: "/wavelength", label: "Wavelength", active: isCurrent(pathname, "/wavelength") },
    { href: "/matches", label: "Matches", active: isCurrent(pathname, "/matches") },
    { href: "/safety", label: "Safety", active: isCurrent(pathname, "/safety") },
    { href: "/you", label: "Profile", active: isCurrent(pathname, "/you") },
  ];

  return (
    <div className={`shell ${eventMode ? "shell-event" : ""} ${adminMode ? "shell-admin" : ""}`}>
      <a className="skip" href="#content">Skip to content</a>
      <div className="topbar-wrap">
        <header className="topbar nav-v2">
          <div className="nav-left">
            <Link href="/" className="wordmark" aria-label="SamePage home">
              <BrandMark />
              <span>SamePage</span>
            </Link>
          </div>

          <nav className="desktop-nav nav-rail" aria-label="Primary">
            {desktopLinks.map((link) => (
              <Link
                key={link.label}
                href={link.href}
                aria-current={link.active ? "page" : undefined}
                className={link.active ? "nav-rail-link is-active" : "nav-rail-link"}
              >
                <span className="nav-rail-text">{link.label}</span>
                {link.href === "/matches" && matchCount > 0 ? <span className="desktop-count">{matchCount}</span> : null}
              </Link>
            ))}
          </nav>

          <div className="nav-right">
            <button
              type="button"
              className="sound-toggle-btn"
              onClick={() => {
                const next = !muted;
                setSoundMuted(next);
                setMuted(next);
              }}
              aria-label={muted ? "Unmute subtle sound cues" : "Mute sound cues"}
              aria-pressed={!muted}
              title={muted ? "Sound muted" : "Sound cues on"}
            >
              {muted ? (
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M4 9v6h3l4 4V5L7 9H4Z"/><path d="m15 9 5 5M20 9l-5 5"/></svg>
              ) : (
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M4 9v6h3l4 4V5L7 9H4Z"/><path d="M16 9a4 4 0 0 1 0 6M19 6a8 8 0 0 1 0 12"/></svg>
              )}
            </button>
            <Link href="/you" className="nav-profile-chip" aria-label="Open profile">
              <span className="nav-profile-dot" aria-hidden="true" />
              <span>{state.profile ? "Profile" : "Guest"}</span>
            </Link>
            <Link href={phase === "idle" ? "/wavelength" : mysteryHref} className="topbar-cta" data-live={eventLive ? "true" : undefined}>
              <span className="topbar-cta-dot" aria-hidden="true" />
              <span>{eventLive ? "ROOM LIVE" : "ROOM LIVE"}</span>
            </Link>
          </div>
        </header>
      </div>

      <main id="content" className={`column ${eventMode ? "column-event" : ""}`}>
        {ready ? children : <div className="skeleton" aria-label="Loading" />}
      </main>

      {!eventMode && (
        <ScrollReveal variant="rise">
          <footer className="site-footer">
            <div className="site-footer-card">
              <div className="site-footer-grid">
                <div className="site-footer-brand">
                  <Link href="/" className="wordmark">
                    <BrandMark />
                    <span>SamePage</span>
                  </Link>
                  <p className="quiet">
                    Anonymous, conversation-first connection — open 24/7. Plus a nightly 9:00 PM IST blind-date room where names unlock only on a mutual yes.
                  </p>
                  <span className="status-pill">
                    <span className="status-pill-dot" aria-hidden="true" />
                    Open 24/7 · 9:00 PM IST blind date
                  </span>
                </div>
                <div className="site-footer-cols">
                  <div className="site-footer-col">
                    <span className="meta">RITUAL</span>
                    <Link href="/">Home</Link>
                    <Link href="/instant">Instant chat</Link>
                    <Link href="/discover">Discover Swipe</Link>
                    <Link href="/wavelength">Wavelength Deck</Link>
                    <Link href="/onboarding">Build profile</Link>
                  </div>
                  <div className="site-footer-col">
                    <span className="meta">CONNECTIONS</span>
                    <Link href="/matches">Matches</Link>
                    <Link href="/you">Your profile</Link>
                    <Link href="/auth">Sign in</Link>
                  </div>
                  <div className="site-footer-col">
                    <span className="meta">TRUST &amp; LEGAL</span>
                    <Link href="/safety">Safety &amp; trust</Link>
                    <Link href="/privacy">Privacy policy</Link>
                    <Link href="/terms">Terms of service</Link>
                    <Link href="/admin">Moderation</Link>
                  </div>
                </div>
              </div>
              <div className="site-footer-bottom">
                <span className="meta">SamePage · 18+ · City-level only · Privacy by design</span>
                <a href="#content" className="feature-link">Back to top ↑</a>
              </div>
            </div>
          </footer>
        </ScrollReveal>
      )}

      <nav className="bottom-nav bottom-dock" aria-label="Primary">
        {mobileLinks.map((link) => (
          <Link
            key={link.label}
            href={link.href}
            data-emphasis={link.emphasis ? "true" : undefined}
            aria-current={link.active ? "page" : undefined}
          >
            <NavIcon kind={link.kind} />
            <span>{link.label}</span>
            {link.href === "/matches" && matchCount > 0 ? (
              <span className="nav-count" aria-label={`${matchCount} matches`}>{matchCount}</span>
            ) : null}
          </Link>
        ))}
      </nav>
    </div>
  );
}
