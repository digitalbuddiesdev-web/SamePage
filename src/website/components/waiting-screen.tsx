"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { RitualOrbitGraphic } from "@/website/components/art-showcase";
import { prompts } from "@/lib/sample";
import { playChime } from "@/lib/sound";
import { useStore } from "@/lib/store";

export function WaitingScreen() {
  const router = useRouter();
  const { state, beginRoom, leaveQueue } = useStore();
  const [pairFound, setPairFound] = useState(false);
  const [warmupIdx, setWarmupIdx] = useState(0);
  const hasProfile = state.profile !== null;

  useEffect(() => {
    if (!hasProfile) {
      router.replace("/onboarding");
      return;
    }
    if (state.night.phase === "room") router.replace("/room");
    else if (state.night.phase === "reveal" || state.night.phase === "closed" || state.night.phase === "matched") router.replace("/reveal");
    else if (state.night.phase !== "waiting") router.replace("/");
  }, [hasProfile, state.night.phase, router]);

  useEffect(() => {
    if (!hasProfile || state.night.phase !== "waiting") return;
    if (state.night.roomId) {
      setPairFound(true);
      playChime("spark");
      return;
    }
    let cancelled = false;
    const check = async () => { if (!cancelled) await beginRoom(); };
    void check();
    const id = window.setInterval(() => void check(), 2500);
    return () => { cancelled = true; window.clearInterval(id); };
  }, [hasProfile, state.night.phase, state.night.roomId, beginRoom]);

  if (!hasProfile || state.night.phase !== "waiting") return null;

  return (
    <motion.section
      className="wq-shell"
      aria-label="Waiting for tonight's pairing"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
    >
      <div className="wq-brand">
        <Link href="/" className="wq-brand-link" aria-label="SamePage home">
          <Image src="/brand/same-page-mark.svg" width={26} height={26} alt="" priority />
          <span>SamePage</span>
        </Link>
      </div>

      <div className={`wq-card panel ${pairFound ? "is-ready" : ""}`}>
        <div className="wq-visual" aria-hidden="true">
          <span className="wq-halo wq-halo-1" />
          <span className="wq-halo wq-halo-2" />
          <div className="wq-orbit-wrap">
            <RitualOrbitGraphic />
          </div>
        </div>

        <span className={`wq-pill ${pairFound ? "is-ready" : ""}`} aria-live="polite">
          <i aria-hidden="true" />
          {pairFound ? "PAIR READY" : "IN QUEUE · 9:00 PM"}
        </span>

        <h1>
          {pairFound ? "Your room is ready." : "Finding someone who fits…"}
        </h1>

        <p className="wq-sub">
          {pairFound
            ? "Connecting your anonymous room now. Seven minutes, zero names or photos."
            : `Matching on ${state.profile?.city ?? "your city"}, intention, and wavelength.`}
        </p>

        <div className="wq-warmup">
          <div className="wq-warmup-head">
            <span className="meta">WARM-UP PROMPT</span>
            <button
              type="button"
              className="wq-shuffle-btn"
              onClick={() => {
                playChime("spark");
                setWarmupIdx((i) => (i + 1) % prompts.length);
              }}
            >
              Shuffle &#8635;
            </button>
          </div>
          <div className="wq-warmup-stage">
            <AnimatePresence mode="wait" initial={false}>
              <motion.p
                key={warmupIdx}
                className="wq-warmup-text"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              >
                &ldquo;{prompts[warmupIdx]}&rdquo;
              </motion.p>
            </AnimatePresence>
          </div>
        </div>

        <div className="wq-actions">
          {pairFound ? (
            <button className="btn wq-primary" type="button" onClick={() => beginRoom()}>
              Enter room now &rarr;
            </button>
          ) : null}
          <button
            className="btn-ghost wq-leave"
            type="button"
            onClick={() => {
              leaveQueue();
              router.replace("/");
            }}
          >
            Leave queue
          </button>
        </div>

        <p className="wq-note">
          Names and photos stay locked until both people independently say yes.
        </p>
      </div>
    </motion.section>
  );
}
