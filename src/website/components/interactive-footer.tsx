"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { readPreviewDoor } from "@/lib/clock";
import { isSoundMuted, playChime, setSoundMuted } from "@/lib/sound";
import { formatLead } from "@/lib/time";

const FOOTER_PROMPTS = [
  "What’s a tiny detail someone remembers about you that instantly makes your day?",
  "If Friday plans vanished at 8:30 PM, where do you end up tonight?",
  "Old film songs on a late drive or total silence with the window down?",
  "What’s the most underrated quiet corner in your city?",
  "One comfort meal you never get tired of ordering on a rainy evening?",
] as const;

export function InteractiveFooter() {
  const footerRef = useRef<HTMLElement>(null);
  const [promptIdx, setPromptIdx] = useState(0);
  const [copied, setCopied] = useState(false);
  const [muted, setMuted] = useState(false);
  const [doorText, setDoorText] = useState("9:00 PM IST nightly");
  const [doorOpen, setDoorOpen] = useState(false);

  useEffect(() => {
    setMuted(isSoundMuted());
    const syncSound = () => setMuted(isSoundMuted());
    window.addEventListener("same-page-sound-change", syncSound);

    const syncDoor = () => {
      const reading = readPreviewDoor();
      setDoorOpen(reading.open);
      setDoorText(reading.open ? "9:00 PM room is open" : `${formatLead(reading.untilNine)} to 9 PM`);
    };
    syncDoor();
    const timer = window.setInterval(syncDoor, 30_000);

    return () => {
      window.removeEventListener("same-page-sound-change", syncSound);
      window.clearInterval(timer);
    };
  }, []);

  function handlePointerMove(e: React.PointerEvent<HTMLElement>) {
    const el = footerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    el.style.setProperty("--fx", `${x.toFixed(1)}%`);
    el.style.setProperty("--fy", `${y.toFixed(1)}%`);
  }

  function shufflePrompt() {
    setCopied(false);
    setPromptIdx((prev) => (prev + 1) % FOOTER_PROMPTS.length);
    playChime("spark");
  }

  async function copyPrompt() {
    try {
      await navigator.clipboard.writeText(FOOTER_PROMPTS[promptIdx]);
      setCopied(true);
      playChime("spark");
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  function toggleSound() {
    const next = !muted;
    setSoundMuted(next);
    setMuted(next);
  }

  function scrollToTop() {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <footer
      ref={footerRef}
      className="site-footer if-footer"
      onPointerMove={handlePointerMove}
    >
      <div className="if-card">
        <div className="if-glow" aria-hidden="true" />

        {/* Upper Band: Brand + Icebreaker Roulette + Nav Columns */}
        <div className="if-top-grid">
          <div className="if-brand-col">
            <Link href="/" className="wordmark if-wordmark">
              <Image
                className="brand-mark"
                src="/brand/same-page-mark.svg"
                width={32}
                height={32}
                alt=""
              />
              <span>SamePage</span>
            </Link>
            <p className="quiet if-tagline">
              Anonymous, conversation-first connection — open 24/7. Plus a nightly 9:00 PM IST blind-date room where names unlock only on a mutual yes.
            </p>
            <Link href={doorOpen ? "/waiting" : "/instant"} className="if-door-pill" data-open={doorOpen ? "true" : undefined}>
              <span className="if-door-dot" aria-hidden="true" />
              <span>{doorText}</span>
              <span className="if-door-arrow" aria-hidden="true">&rarr;</span>
            </Link>
          </div>

          <div className="if-cols">
            <div className="if-col">
              <span className="meta">RITUAL</span>
              <Link href="/">Home</Link>
              <Link href="/instant">Instant chat</Link>
              <Link href="/discover">Discover</Link>
              <Link href="/wavelength">Wavelength deck</Link>
              <Link href="/groups">Groups</Link>
            </div>
            <div className="if-col">
              <span className="meta">CONNECTIONS</span>
              <Link href="/matches">Matches</Link>
              <Link href="/onboarding">Build profile</Link>
              <Link href="/you">Your profile</Link>
              <Link href="/auth">Sign in</Link>
            </div>
            <div className="if-col">
              <span className="meta">TRUST &amp; LEGAL</span>
              <Link href="/safety">Safety &amp; trust</Link>
              <Link href="/privacy">Privacy policy</Link>
              <Link href="/terms">Terms of service</Link>
              <Link href="/admin">Moderation</Link>
            </div>
          </div>

          <aside className="if-prompt-widget" aria-label="Tonight's icebreaker generator">
            <div className="if-prompt-head">
              <span className="meta">ICEBREAKER ROULETTE</span>
              <button
                type="button"
                className="if-shuffle-btn"
                onClick={shufflePrompt}
                aria-label="Shuffle icebreaker prompt"
              >
                Shuffle &#8635;
              </button>
            </div>

            <div className="if-prompt-stage">
              <AnimatePresence mode="wait" initial={false}>
                <motion.p
                  key={promptIdx}
                  className="if-prompt-text"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                >
                  &ldquo;{FOOTER_PROMPTS[promptIdx]}&rdquo;
                </motion.p>
              </AnimatePresence>
            </div>

            <div className="if-prompt-actions">
              <button type="button" className="if-mini-btn" onClick={() => void copyPrompt()}>
                {copied ? "Copied ✓" : "Copy line"}
              </button>
              <Link href="/instant" className="if-mini-btn is-accent">
                Use in chat &rarr;
              </Link>
            </div>
          </aside>
        </div>

        {/* Monumental Decorative Wordmark */}
        <div className="if-mega-wrap" aria-hidden="true">
          <span className="if-mega-text">SamePage</span>
        </div>

        {/* Bottom Utility Bar */}
        <div className="if-bottom">
          <span className="meta">18+ · City-level only · Privacy by design</span>

          <div className="if-bottom-actions">
            <button
              type="button"
              className="if-util-btn"
              onClick={toggleSound}
              aria-pressed={!muted}
            >
              <span className="if-sound-dot" data-muted={muted ? "true" : undefined} aria-hidden="true" />
              <span>{muted ? "Sound off" : "Sound on"}</span>
            </button>

            <button type="button" className="if-util-btn" onClick={scrollToTop}>
              Back to top &uarr;
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
