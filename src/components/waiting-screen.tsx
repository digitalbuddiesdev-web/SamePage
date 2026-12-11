"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { MotionArtCard, RitualOrbitGraphic } from "@/components/art-showcase";
import { PairingMarks } from "@/components/marks";
import { OrbField } from "@/components/orb-field";
import { StatusPill } from "@/components/status-pill";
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
    if (state.night.roomId && !state.demoMode) {
      setPairFound(true);
      playChime("spark");
      const enterId = window.setTimeout(() => beginRoom(), 700);
      return () => window.clearTimeout(enterId);
    }
    const foundId = window.setTimeout(() => {
      setPairFound(true);
      playChime("spark");
    }, 1100);
    const enterId = window.setTimeout(() => beginRoom(), 1950);
    return () => {
      window.clearTimeout(foundId);
      window.clearTimeout(enterId);
    };
  }, [hasProfile, state.night.phase, state.night.roomId, state.demoMode, beginRoom]);

  if (!hasProfile || state.night.phase !== "waiting") return null;

  return (
    <motion.section
      className="queue-experience"
      aria-label="Waiting for tonight's pairing"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28 }}
    >
      <div className="queue-copy panel">
        <StatusPill
          label={pairFound ? "PAIR READY" : "NIGHTLY QUEUE · 9:00 PM"}
          tone={pairFound ? "rose" : "primary"}
        />
        <h1>
          {pairFound ? "Someone is walking toward the same door." : "Finding someone who fits…"}
        </h1>
        <p className="lede">
          {pairFound
            ? "Connecting your anonymous room now. Seven minutes, zero names or photos."
            : "Stay right here. We're matching you with one compatible person for tonight's seven-minute room."}
        </p>
        <PairingMarks />
        <p className="queue-status" aria-live="polite">
          {pairFound
            ? "Entering tonight's room…"
            : `Matching by age, ${state.profile?.city ?? "city"}, intention, and wavelength…`}
        </p>

        <div className="waiting-warmup-card">
          <div className="waiting-warmup-head">
            <span className="meta">WARM-UP ICEBREAKER</span>
            <button
              type="button"
              className="feature-link"
              onClick={() => setWarmupIdx((i) => (i + 1) % prompts.length)}
            >
              Shuffle &rarr;
            </button>
          </div>
          <p className="quiet">&ldquo;{prompts[warmupIdx]}&rdquo;</p>
        </div>

        <p className="queue-preview-note">
          Names and photos remain locked until both participants independently choose Yes.
        </p>
        <div className="actions">
          {pairFound ? (
            <button className="btn" type="button" onClick={() => beginRoom()}>
              Enter room now &rarr;
            </button>
          ) : null}
          <button
            className="btn-ghost"
            type="button"
            onClick={() => {
              leaveQueue();
              router.replace("/");
            }}
          >
            Leave queue
          </button>
        </div>
      </div>
      <div className="queue-art orb-stage" aria-hidden="true">
        <OrbField mode={pairFound ? "pair" : "orbit"} />
        <MotionArtCard
          src="/art/human-room-duo.jpg"
          alt="Two 3D stylized strangers separated by a frosted glass veil"
          aspect="square"
          floatMode="breathe"
        />
        <div className="queue-orbit-overlay">
          <RitualOrbitGraphic />
        </div>
      </div>
    </motion.section>
  );
}
