"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useMotionValue, useTransform, type PanInfo } from "framer-motion";
import { AnimatedSwitch } from "@/website/components/ui/animated-switch";
import { scoreCompatibility } from "@/lib/matching";
import { cities, intentions, partners } from "@/lib/sample";
import { playChime } from "@/lib/sound";
import { useStore } from "@/lib/store";
import { SelectField } from "@/website/components/profile-form";
import { useToast } from "@/website/components/toast";
import type { PartnerPersona } from "@/lib/types";

type SwipeHistoryItem = {
  partnerId: string;
  action: "like" | "super" | "pass";
};

function SwipeCard({
  candidate,
  sharedSignals,
  compatibilityScore,
  veilPeek,
  onSwipe,
}: {
  candidate: PartnerPersona;
  sharedSignals: string[];
  compatibilityScore: number;
  veilPeek: boolean;
  onSwipe: (action: "like" | "super" | "pass") => void;
}) {
  const [photoIdx, setPhotoIdx] = useState(0);
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-220, 0, 220], [-14, 0, 14]);
  const likeOpacity = useTransform(x, [25, 120], [0, 1]);
  const passOpacity = useTransform(x, [-120, -25], [1, 0]);

  const photos = candidate.photos && candidate.photos.length > 0
    ? candidate.photos
    : ["/art/character-female.jpg", "/art/human-wavelength.jpg", "/art/human-room-duo.jpg", "/images/night-ritual.webp"];

  const activePhoto = photos[photoIdx % photos.length];

  function handleDragEnd(_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) {
    if (info.offset.x > 115 || info.velocity.x > 480) {
      onSwipe("like");
    } else if (info.offset.x < -115 || info.velocity.x < -480) {
      onSwipe("pass");
    }
  }

  return (
    <motion.article
      className="swipe-card panel"
      style={{ x, rotate }}
      drag="x"
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={0.85}
      onDragEnd={handleDragEnd}
      initial={{ scale: 0.94, opacity: 0, y: 18 }}
      animate={{ scale: 1, opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.92, transition: { duration: 0.2 } }}
      transition={{ type: "spring", stiffness: 360, damping: 28 }}
    >
      {/* Photo Stage with 4-Photo Story Bars & Tap Zones */}
      <div className="swipe-photo-stage">
        <div className="swipe-photo-bars" aria-hidden="true">
          {photos.map((_, idx) => (
            <span key={idx} className={idx === photoIdx ? "is-active" : ""} />
          ))}
        </div>

        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={activePhoto}
          alt={`${candidate.name} photo ${photoIdx + 1}`}
          className="swipe-photo-img"
          style={{
            filter: veilPeek
              ? "blur(3px) saturate(1.06)"
              : "blur(16px) brightness(0.76) saturate(1.1)",
          }}
        />
        <div className="swipe-photo-gradient" aria-hidden="true" />

        {/* Left / Right tap zones to cycle through all 4+ photos */}
        <button
          type="button"
          className="swipe-tap-zone is-prev"
          aria-label="Previous photo"
          onClick={() => setPhotoIdx((i) => (i - 1 + photos.length) % photos.length)}
        />
        <button
          type="button"
          className="swipe-tap-zone is-next"
          aria-label="Next photo"
          onClick={() => setPhotoIdx((i) => (i + 1) % photos.length)}
        />

        {/* Drag Stamps */}
        <motion.span className="swipe-stamp is-like" style={{ opacity: likeOpacity }}>
          LIKE ♥
        </motion.span>
        <motion.span className="swipe-stamp is-pass" style={{ opacity: passOpacity }}>
          PASS ✕
        </motion.span>

        <div className="swipe-photo-badges">
          <span className="status-pill" data-tone="rose">
            <span className="status-pill-dot" aria-hidden="true" />
            {veilPeek ? "Soft veil peek" : "Veiled until match"}
          </span>
          <span className="meta">
            {photoIdx + 1}/{photos.length}
          </span>
        </div>
      </div>

      {/* Wavelength-First Identity & Bio */}
      <div className="swipe-card-body">
        <div className="swipe-card-title">
          <div>
            <h2>
              {candidate.name}, {candidate.age}
            </h2>
            <p className="meta">
              {candidate.city} · {candidate.intention}
            </p>
          </div>
          <span className="swipe-resonance-badge">
            {compatibilityScore}% match
          </span>
        </div>

        <p className="swipe-card-bio">{candidate.bio}</p>

        <div className="swipe-card-daily">
          <small>DAILY WAVELENGTH</small>
          <p>&ldquo;{candidate.dailyAnswer}&rdquo;</p>
        </div>

        <div className="chips">
          {sharedSignals.slice(0, 2).map((sig) => (
            <span key={sig} className="chip" data-shared="true">
              ✦ {sig}
            </span>
          ))}
          {candidate.interests.slice(0, 4).map((interest) => (
            <span key={interest} className="chip">
              {interest}
            </span>
          ))}
        </div>
      </div>
    </motion.article>
  );
}

export function DiscoverScreen() {
  const { state, swipeAction } = useStore();
  const { toast } = useToast();
  const [history, setHistory] = useState<SwipeHistoryItem[]>([]);
  const [veilPeek, setVeilPeek] = useState(false);
  const [boostActive, setBoostActive] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [cityFilter, setCityFilter] = useState("");
  const [intentionFilter, setIntentionFilter] = useState("");
  const [maxAge, setMaxAge] = useState<number>(38);
  const [sparkNote, setSparkNote] = useState("");
  const [matchedCandidate, setMatchedCandidate] = useState<PartnerPersona | null>(null);
  const [particleBurst, setParticleBurst] = useState<"like" | "super" | null>(null);
  const [actionError, setActionError] = useState("");

  const swipedIds = useMemo(() => new Set(history.map((h) => h.partnerId)), [history]);

  const deck = useMemo(() => {
    return partners
      .filter((p) => {
        if (swipedIds.has(p.id)) return false;
        if (cityFilter && p.city !== cityFilter) return false;
        if (intentionFilter && p.intention !== intentionFilter) return false;
        if (p.age > maxAge) return false;
        if (state.profile && !state.profile.seeking.includes(p.gender)) return false;
        return true;
      })
      .map((p) => ({
        candidate: p,
        compat: scoreCompatibility(state.profile, state.wavelength, p),
      }))
      .sort((a, b) => b.compat.score - a.compat.score);
  }, [swipedIds, cityFilter, intentionFilter, maxAge, state.profile, state.wavelength]);

  const currentItem = deck[0] ?? null;
  const current = currentItem?.candidate ?? null;

  const triggerSwipe = useCallback(
    async (action: "like" | "super" | "pass") => {
      if (!current) return;
      const result = await swipeAction(current.id, action, action === "super" ? sparkNote : "");
      if (result.error) {
        setActionError(result.error);
        toast({ title: "Could not record swipe", description: result.error, tone: "error" });
        return;
      }
      setActionError("");
      setHistory((prev) => [...prev, { partnerId: current.id, action }]);
      setSparkNote("");
      if (action === "like" || action === "super") {
        setParticleBurst(action);
        playChime(result.matched ? "match" : "spark");
        window.setTimeout(() => setParticleBurst(null), 650);
        if (action === "super" && !result.matched) {
          toast({ title: "Spark note sent", description: `Your note is waiting for ${current.name}.`, tone: "spark" });
        }
      }
      if (result.matched) {
        setMatchedCandidate(current);
        toast({ title: `Matched with ${current.name}!`, tone: "spark" });
      }
    },
    [current, sparkNote, swipeAction, toast]
  );

  const handleRewind = useCallback(() => {
    setHistory((prev) => {
      if (prev.length === 0) return prev;
      toast({ title: "Rewound last card", tone: "info", durationMs: 2200 });
      return prev.slice(0, -1);
    });
  }, [toast]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && matchedCandidate) {
        e.preventDefault();
        setMatchedCandidate(null);
        return;
      }
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA") return;
      if (e.key === "ArrowRight") {
        e.preventDefault();
        triggerSwipe("like");
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        triggerSwipe("pass");
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        triggerSwipe("super");
      } else if ((e.key === "r" || e.key === "R") && history.length > 0) {
        e.preventDefault();
        handleRewind();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [triggerSwipe, handleRewind, history.length, matchedCandidate]);

  return (
    <div className="discover-page">
      <div className="discover-header">
        <div>
          <span className="meta">VEILED SWIPE DECK · {deck.length} IN STACK</span>
          <h1>Discover</h1>
          <p className="lede">
            Drag left or right, tap photos to cycle all 4 frames, or send a Super Spark with a note. Photos stay veiled until you match.
          </p>
          <p className="meta" style={{ marginTop: 8 }}>
            Preview deck of sample profiles. Likes and passes are saved to your account; mutual matching is not enabled here yet.
          </p>
          {actionError ? <p className="note error" role="status">{actionError}</p> : null}
        </div>

        <div className="discover-toolbar">
          <label className="switch-row-label" htmlFor="discover-veil-switch">
            <span>{veilPeek ? "Peek veil" : "Full veil"}</span>
            <AnimatedSwitch
              id="discover-veil-switch"
              size="sm"
              checked={veilPeek}
              onCheckedChange={setVeilPeek}
              ariaLabel="Toggle soft veil peek on swipe cards"
              onIcon="◉"
              offIcon="◌"
            />
          </label>
          <button
            type="button"
            className="chip"
            aria-pressed={boostActive}
            onClick={() => setBoostActive((v) => !v)}
          >
            {boostActive ? "⚡ Boosted (30m)" : "⚡ Boost"}
          </button>
          <button
            type="button"
            className="btn-ghost"
            onClick={() => setFiltersOpen((v) => !v)}
          >
            {filtersOpen ? "Hide filters" : "Filters"}
          </button>
        </div>
      </div>

      {filtersOpen ? (
        <section className="discover-filters panel" aria-label="Discovery filters">
          <div className="field">
            <label htmlFor="filter-city">City</label>
            <SelectField
              id="filter-city"
              value={cityFilter || "All cities"}
              onChange={(v) => setCityFilter(v === "All cities" ? "" : v)}
              options={["All cities", ...cities]}
              placeholder="All cities"
            />
          </div>
          <div className="field">
            <label htmlFor="filter-intention">Intention</label>
            <SelectField
              id="filter-intention"
              value={intentionFilter || "Any intention"}
              onChange={(v) => setIntentionFilter(v === "Any intention" ? "" : v)}
              options={["Any intention", ...intentions]}
              placeholder="Any intention"
            />
          </div>
          <div className="field">
            <label htmlFor="filter-age">Max age: {maxAge}</label>
            <input
              id="filter-age"
              type="range"
              min={22}
              max={45}
              value={maxAge}
              onChange={(e) => setMaxAge(Number(e.target.value))}
            />
          </div>
          {cityFilter || intentionFilter || maxAge < 45 ? (
            <div style={{ display: "flex", alignItems: "flex-end" }}>
              <button
                type="button"
                className="btn-ghost"
                onClick={() => { setCityFilter(""); setIntentionFilter(""); setMaxAge(45); }}
              >
                Reset filters
              </button>
            </div>
          ) : null}
        </section>
      ) : null}

      <div className="discover-stage">
        <AnimatePresence mode="wait">
          {current && currentItem ? (
            <SwipeCard
              key={current.id}
              candidate={current}
              sharedSignals={currentItem.compat.sharedSignals}
              compatibilityScore={currentItem.compat.score}
              veilPeek={veilPeek}
              onSwipe={triggerSwipe}
            />
          ) : (
            <motion.div
              key="empty"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              className="swipe-empty panel"
            >
              <h2>You&apos;ve explored everyone in tonight&apos;s stack</h2>
              <p className="quiet">
                Rewind your last pass, reset the stack, or join the 9:00 PM IST live room.
              </p>
              <div className="actions">
                <button type="button" className="btn" onClick={() => setHistory([])}>
                  Refresh stack
                </button>
                <Link href="/waiting" className="btn-ghost">
                  Enter 9 PM room &rarr;
                </Link>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {current ? (
          <>
            <div className="swipe-spark-note">
              <input
                type="text"
                maxLength={120}
                value={sparkNote}
                onChange={(e) => setSparkNote(e.target.value)}
                placeholder="Optional note for Super Spark ✦…"
                aria-label="Optional Super Spark message"
              />
            </div>

            <div className="swipe-controls" role="group" aria-label="Swipe actions">
              <button
                type="button"
                className="swipe-action-btn is-rewind"
                onClick={handleRewind}
                disabled={history.length === 0}
                title="Rewind last swipe"
                aria-label="Rewind"
              >
                ↺
              </button>
              <button
                type="button"
                className="swipe-action-btn is-pass"
                onClick={() => triggerSwipe("pass")}
                title="Pass (Left arrow)"
                aria-label="Pass"
              >
                ✕
              </button>
              <button
                type="button"
                className="swipe-action-btn is-super"
                onClick={() => triggerSwipe("super")}
                title="Super Spark (Up arrow)"
                aria-label="Super Spark"
              >
                ✦
                {particleBurst === "super" ? <span className="swipe-burst is-super" aria-hidden="true" /> : null}
              </button>
              <button
                type="button"
                className="swipe-action-btn is-like"
                onClick={() => triggerSwipe("like")}
                title="Like (Right arrow)"
                aria-label="Like"
              >
                ♥
                {particleBurst === "like" ? <span className="swipe-burst is-like" aria-hidden="true" /> : null}
              </button>
            </div>
            <p className="meta" style={{ textAlign: "center", margin: 0 }}>
              Keys: &larr; Pass &middot; &uarr; Super Spark &middot; &rarr; Like &middot; R Rewind
            </p>
          </>
        ) : null}
      </div>

      {/* Mutual Match Celebration Overlay */}
      <AnimatePresence>
        {matchedCandidate ? (
          <motion.div
            className="swipe-match-modal"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            role="dialog"
            aria-modal="true"
            aria-label="It's a match"
          >
            <motion.div
              className="swipe-match-card panel"
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.92, y: 12 }}
            >
              <span className="status-pill" data-tone="rose">
                <span className="status-pill-dot" aria-hidden="true" />
                VEIL LIFTED · MUTUAL MATCH
              </span>
              <h2>You &amp; {matchedCandidate.name}</h2>
              <p className="quiet">
                Both of you connected on shared wavelength. Photos and your private thread are now unlocked.
              </p>
              <div className="swipe-match-photos">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={state.profile?.photos?.[0] || "/art/character-male.jpg"}
                  alt="You"
                />
                <span className="swipe-match-spark">✦</span>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={matchedCandidate.photos?.[0] || "/art/character-female.jpg"}
                  alt={matchedCandidate.name}
                />
              </div>
              <div className="actions">
                <Link
                  href={`/matches/${matchedCandidate.id}`}
                  className="btn"
                  onClick={() => setMatchedCandidate(null)}
                >
                  Send a message &rarr;
                </Link>
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => setMatchedCandidate(null)}
                >
                  Keep swiping
                </button>
              </div>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
