"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { ScrollReveal } from "@/website/components/scroll-reveal";
import { InteractiveFooter } from "@/website/components/interactive-footer";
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
  const { ready, state, sessionEmail } = useStore();
  const eventMode = pathname === "/waiting" || pathname === "/room" || pathname === "/reveal";
  const standaloneMode = pathname === "/instant";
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
    { href: "/instant", label: "Instant", active: isCurrent(pathname, "/instant") },
    { href: "/discover", label: "Discover", active: isCurrent(pathname, "/discover") },
    { href: "/groups", label: "Rooms", active: isCurrent(pathname, "/groups") || isCurrent(pathname, "/rooms") },
    { href: "/wavelength", label: "Wavelength", active: isCurrent(pathname, "/wavelength") },
    { href: "/matches", label: "Matches", active: isCurrent(pathname, "/matches") },
  ];

  const profileChipHref = state.profile ? "/you" : sessionEmail ? "/onboarding" : "/auth";
  const profileChipActive =
    isCurrent(pathname, "/you") || isCurrent(pathname, "/onboarding") || isCurrent(pathname, "/auth");
  const ctaHref = phase === "idle" ? "/wavelength" : mysteryHref;
  const ctaActive =
    phase !== "idle" && (pathname === "/waiting" || pathname === "/room" || pathname === "/reveal");

  return (
    <div className={`shell ${eventMode ? "shell-event" : ""} ${standaloneMode ? "shell-standalone" : ""} ${adminMode ? "shell-admin" : ""}`}>
      <a className="skip" href="#content">Skip to content</a>
      {!standaloneMode && (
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
                {link.active ? (
                  <motion.span
                    layoutId="nav-active-pill"
                    className="nav-active-glide"
                    transition={{ type: "spring", stiffness: 420, damping: 34 }}
                    aria-hidden="true"
                  />
                ) : null}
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
            <Link
              href={profileChipHref}
              aria-current={profileChipActive ? "page" : undefined}
              className={`nav-profile-chip ${profileChipActive ? "is-active" : ""}`}
              aria-label={state.profile ? "Open profile" : sessionEmail ? "Finish profile" : "Sign in"}
            >
              <span className="nav-profile-dot" aria-hidden="true" />
              <span>
                {state.profile
                  ? state.profile.name.trim().split(/\s+/)[0] || "Profile"
                  : sessionEmail
                    ? "Build profile"
                    : "Sign in"}
              </span>
            </Link>
            <Link
              href={ctaHref}
              aria-current={ctaActive ? "page" : undefined}
              className={`topbar-cta ${ctaActive ? "is-active" : ""}`}
              data-live={eventLive ? "true" : undefined}
            >
              <span className="topbar-cta-dot" aria-hidden="true" />
              <span>{eventLive ? "Live now" : "9 PM room"}</span>
            </Link>
          </div>
        </header>
      </div>
      )}

      <main id="content" className={`column ${eventMode ? "column-event" : ""} ${standaloneMode ? "column-standalone" : ""}`}>
        {ready ? children : <div className="skeleton" aria-label="Loading" />}
      </main>

      {!eventMode && !standaloneMode && (
        <ScrollReveal variant="rise">
          <InteractiveFooter />
        </ScrollReveal>
      )}

      {!standaloneMode && (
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
      )}
    </div>
  );
}
