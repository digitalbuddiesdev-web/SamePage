"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { OrbField } from "@/website/components/orb-field";
import { Sigil } from "@/website/components/sigil";
import { StatusPill } from "@/website/components/status-pill";
import { VeilIndicator } from "@/website/components/veil-indicator";
import { playChime } from "@/lib/sound";
import { useStore } from "@/lib/store";
import { createClient as createSupabaseClient } from "@/lib/supabase/client";

export function RevealScreen() {
  const router = useRouter();
  const { state, vote, resetNight } = useStore();
  const [tilt, setTilt] = useState<"left" | "right" | null>(null);
  const [voteError, setVoteError] = useState("");

  const choose = useCallback((choice: "yes" | "no") => {
    setVoteError("");
    void vote(choice).then((failure) => { if (failure) setVoteError(failure); });
  }, [vote]);
  const hasProfile = state.profile !== null;
  const phase = state.night.phase;
  const allowed = hasProfile && (phase === "reveal" || phase === "closed" || phase === "matched");
  const choosing = phase === "reveal" && state.night.yourVote === null && !state.night.reported;
  const matched = state.matches[0];
  const partnerName = matched?.partnerProfile?.name || "Your match";
  const sharedSignals = useMemo(() => matched?.sharedSignals ?? [], [matched?.sharedSignals]);

  useEffect(() => {
    if (!hasProfile) {
      router.replace("/onboarding");
      return;
    }
    if (phase === "reveal" || phase === "closed" || phase === "matched") return;
    if (phase === "room") router.replace("/room");
    else if (phase === "waiting") router.replace("/waiting");
    else router.replace("/");
  }, [hasProfile, phase, router]);

  useEffect(() => {
    if (phase === "matched") {
      playChime("match");
    }
  }, [phase]);

  useEffect(() => {
    if (!choosing) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "ArrowLeft") choose("no");
      if (event.key === "ArrowRight") choose("yes");
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [choosing, choose]);

  useEffect(() => {
    const roomId = state.night.roomId;
    if (!roomId || state.night.phase !== "reveal" || !state.night.yourVote) return;
    const supabase = createSupabaseClient();
    if (!supabase) return;
    let active = true;
    const check = async () => {
      const { data } = await supabase.from("rooms").select("status,theme_title").eq("id", roomId).maybeSingle();
      if (!active || !data) return;
      if (data.status === "matched" || data.status === "closed") {
        const { data: result } = await supabase.rpc("cast_vote", {
          p_room: roomId,
          p_choice: state.night.yourVote!,
          p_shared_signals: sharedSignals,
        });
        if (!active) return;
        if (result === "matched" || result === "closed") {
          void vote(state.night.yourVote!);
        }
      }
    };
    void check();
    const id = window.setInterval(() => void check(), 2500);
    return () => {
      active = false;
      window.clearInterval(id);
    };
  }, [state.night.roomId, state.night.phase, state.night.yourVote, sharedSignals, vote]);

  if (!allowed) return null;

  return (
    <motion.div
      className="reveal-page-shell"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28 }}
    >
      <div className="stack">
        <StatusPill
          label={phase === "matched" ? "IT'S A MUTUAL MATCH" : phase === "closed" ? "SESSION ENDED" : "DECISION TIME"}
          tone={phase === "matched" ? "rose" : "primary"}
        />
        <h1>
          {phase === "matched"
            ? "The veil lifted."
            : phase === "closed"
              ? "Tonight’s room has closed."
              : "Time. Do you want to meet the person?"}
        </h1>
      </div>

      {state.night.reported ? (
        <p className="lede">The report was recorded. No name or profile is revealed.</p>
      ) : null}

      {!state.night.reported && phase !== "matched" ? <VeilIndicator /> : null}

      {phase === "matched" ? (
        <>
          <p className="lede">You both said yes. Your profiles, shared wavelength, and private thread are now unlocked.</p>
          <article className="panel mutual-match-result orb-stage">
            <OrbField mode="reveal" />

            {/* Girl on left, Boy on right — lifted veil */}
            <div className="reveal-visual reveal-characters-stage" data-outcome="mutual"><div className="reveal-shutter-left" aria-hidden="true" /><div className="reveal-shutter-right" aria-hidden="true" />
              <div className="reveal-char-card reveal-char-match">
                <Image
                  src="/art/character-female.jpg"
                  alt={partnerName}
                  fill
                  sizes="140px"
                  className="reveal-char-img"
                />
                <span className="reveal-char-tag">{partnerName.split(" ")[0].toUpperCase()}</span>
              </div>
              <div className="reveal-veil-bridge" aria-hidden="true">
                <span className="reveal-bridge-spark">✦</span>
              </div>
              <div className="reveal-char-card reveal-char-you">
                <Image
                  src="/art/character-male.jpg"
                  alt={state.profile?.name ?? "You"}
                  fill
                  sizes="140px"
                  className="reveal-char-img"
                />
                <span className="reveal-char-tag">YOU</span>
              </div>
              <p className="mutual-label">TWO YESSES · VEIL LIFTED</p>
            </div>

            <p className="meta">Mutual reveal · {state.night.themeTitle}</p>
            <div className="identity">
              <div>
                <h2>{partnerName}</h2>
                <p className="meta">
                  {matched?.partnerProfile?.city ?? ""}
                </p>
              </div>
            </div>
            <p>{matched?.partnerProfile?.bio ?? "You both said yes."}</p>
            {sharedSignals.length > 0 ? (
              <div className="shared-signals">
                <p className="meta">Shared wavelength</p>
                <ul className="chips">
                  {sharedSignals.map((signal) => (
                    <li key={signal} className="chip" data-shared="true">
                      ✦ {signal}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            <ul className="chips">
              {(matched?.partnerProfile?.interests ?? []).map((interest) => (<li key={interest} className="chip">{interest}</li>))}
            </ul>
            <div className="actions">
              <Link className="btn btn-accent" href={`/matches/${matched?.matchId ?? ""}`}>
                Open match chat &rarr;
              </Link>
              <Link className="btn-ghost" href="/matches">
                All matches
              </Link>
            </div>
          </article>
        </>
      ) : null}

      {phase === "closed" && !state.night.reported ? (
        <p className="lede">Thanks for showing up tonight. Neither person sees the other&apos;s individual choice—another room opens tomorrow at 9:00 PM IST.</p>
      ) : null}

      {state.night.yourVote && phase === "reveal" && !state.night.reported ? (
        <p className="lede" aria-live="polite">Your choice is in. Waiting for the other person’s private decision…</p>
      ) : null}

      {choosing ? (
        <section className="reveal-deck-wrap" aria-label="Mutual reveal decision">
          <p className="lede">Only you see your choice. Identities unlock only if both of you say yes.</p>
          <article className="reveal-card orb-stage" data-tilt={tilt ?? undefined}>
            <OrbField mode="drift" />
            <div className="reveal-card-inner">
              <Sigil tone="rose" />
              <h2>Quiet Comet</h2>
              <p className="meta">
                {state.night.messages.length} messages exchanged · {state.night.mode === "video" ? "Veiled video room" : "Anonymous text room"}
              </p>
              {sharedSignals.length > 0 ? (
                <ul className="chips">
                  {sharedSignals.slice(0, 3).map((signal) => (
                    <li key={signal} className="chip" data-shared="true">
                      ✦ {signal}
                    </li>
                  ))}
                </ul>
              ) : null}
              <p className="hint">Tip: Use ← or → arrow keys, or tap below.</p>
            </div>
          </article>

          <div className="tinder-actions">
            <button
              className="tinder-btn tinder-btn-pass"
              type="button"
              onMouseEnter={() => setTilt("left")}
              onMouseLeave={() => setTilt(null)}
              onClick={() => choose("no")}
            >
              <span className="tinder-btn-icon" aria-hidden="true">✕</span>
              <span className="tinder-btn-copy">
                <strong>Not this time</strong>
                <small>Close privately</small>
              </span>
            </button>
            <button
              className="tinder-btn tinder-btn-yes"
              type="button"
              onMouseEnter={() => setTilt("right")}
              onMouseLeave={() => setTilt(null)}
              onClick={() => choose("yes")}
            >
              <span className="tinder-btn-icon" aria-hidden="true">♥</span>
              <span className="tinder-btn-copy">
                <strong>Yes, reveal me</strong>
                <small>Unlock on mutual yes</small>
              </span>
            </button>
          </div>
          {voteError ? <p className="error" role="alert">{voteError}</p> : null}
        </section>
      ) : (
        <div className="actions">
          <button
            className="btn-ghost"
            type="button"
            onClick={() => {
              resetNight();
              router.push("/");
            }}
          >
            Start another night
          </button>
        </div>
      )}
    </motion.div>
  );
}



