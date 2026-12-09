"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { MotionArtCard, RitualOrbitGraphic } from "@/components/art-showcase";
import { PairingMarks } from "@/components/marks";
import { OrbField } from "@/components/orb-field";
import { StatusPill } from "@/components/status-pill";
import { useStore } from "@/lib/store";

export function WaitingScreen() {
  const router = useRouter();
  const { state, beginRoom, leaveQueue } = useStore();
  const [pairFound, setPairFound] = useState(false);
  const hasProfile = state.profile !== null;
  const phase = state.night.phase;
  const inQueue = hasProfile && phase === "waiting";

  useEffect(() => {
    if (!hasProfile) {
      router.replace("/onboarding");
      return;
    }
    if (phase === "waiting") return;
    if (phase === "room") router.replace("/room");
    else if (phase === "reveal" || phase === "closed" || phase === "matched") router.replace("/reveal");
    else router.replace("/");
  }, [hasProfile, phase, router]);

  useEffect(() => {
    if (!inQueue) return;
    const pairTimer = window.setTimeout(() => setPairFound(true), 1800);
    const enterTimer = window.setTimeout(() => beginRoom(), 2950);
    return () => {
      window.clearTimeout(pairTimer);
      window.clearTimeout(enterTimer);
    };
  }, [inQueue, beginRoom]);

  if (!inQueue) return null;

  return (
    <section className="queue-experience orb-stage" aria-labelledby="queue-title">
      <div className="queue-copy">
        <StatusPill
          label={pairFound ? "PAIR FOUND" : "IN QUEUE"}
          tone={pairFound ? "live" : "primary"}
        />
        <h1 id="queue-title">
          {pairFound ? "Someone is walking toward the same door." : "Finding someone who fits..."}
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
        <p className="queue-preview-note">
          Names and photos remain locked until both participants independently choose Yes.
        </p>
        <div className="actions">
          {pairFound ? (
            <button className="btn" type="button" onClick={() => beginRoom()}>
              Enter room now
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
    </section>
  );
}
