"use client";

import Link from "next/link";
import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  MotionArtCard,
  RitualOrbitGraphic,
  SafetyPrismGraphic,
} from "@/components/art-showcase";
import { LiveRoomBooth } from "@/components/live-room-booth";
import { ScrollReveal } from "@/components/scroll-reveal";
import { useStore } from "@/lib/store";

type StudioCard = {
  id: string;
  kind: "deck" | "scenario" | "daily";
  tag: string;
  question: string;
  options: readonly string[];
  openerByOption: Record<string, string>;
  vibeTag: string;
};

const studioCards: readonly StudioCard[] = [
  {
    id: "sunday-morning",
    kind: "deck",
    tag: "PERSONALITY DECK",
    question: "My ideal Sunday starts with…",
    vibeTag: "Morning rhythm",
    options: [
      "An early quiet walk",
      "A slow homemade breakfast",
      "Sleeping past ten with chai",
      "A bookstore & filter coffee run",
      "Old film songs while tidying up",
    ],
    openerByOption: {
      "An early quiet walk": "We both like cities before they wake up. What's your favorite quiet street?",
      "A slow homemade breakfast": "Slow Sunday mornings > rushed brunches. What are you making first?",
      "Sleeping past ten with chai": "Zero alarms on Sunday is non-negotiable. Adrak or elaichi chai?",
      "A bookstore & filter coffee run": "Filter coffee and wandering shelves is peak Sunday. Fiction or essays?",
      "Old film songs while tidying up": "Old film songs make chores feel cinematic. Who's always on your queue?",
    },
  },
  {
    id: "last-minute",
    kind: "scenario",
    tag: "SCENARIO ROOM",
    question: "Your Friday plans cancel at 8:30 PM. You…",
    vibeTag: "Spontaneity",
    options: [
      "Turn it into a spontaneous solo dinner",
      "Find a quiet café with a notebook",
      "Stay in and enjoy the quiet",
      "Call one friend for a late walk",
      "Queue a comfort movie & order in",
    ],
    openerByOption: {
      "Turn it into a spontaneous solo dinner": "Solo dinners are underrated. Where do you go when you want good food without small talk?",
      "Find a quiet café with a notebook": "8:30 PM café energy is unmatched. What ends up in that notebook?",
      "Stay in and enjoy the quiet": "Cancelled plans can feel like a small gift. What does your ideal quiet Friday look like?",
      "Call one friend for a late walk": "A late-evening walk beats a loud bar every time. Which route?",
      "Queue a comfort movie & order in": "Best comfort rewatch when Friday opens up unexpectedly?",
    },
  },
  {
    id: "monsoon-evening",
    kind: "scenario",
    tag: "SCENARIO ROOM",
    question: "It starts pouring just as you step out. You…",
    vibeTag: "Atmosphere",
    options: [
      "Duck into the nearest chai stall",
      "Walk in it anyway",
      "Take the long cab ride home with music",
      "Wait under an awning & people-watch",
      "Head straight for hot street food",
    ],
    openerByOption: {
      "Duck into the nearest chai stall": "Rain + roadside chai is undefeated. Do you stay until it clears or brave the drizzle?",
      "Walk in it anyway": "Walking through a sudden downpour is pure main-character energy.",
      "Take the long cab ride home with music": "Rain on a cab window needs a specific soundtrack. What song comes on?",
      "Wait under an awning & people-watch": "Watching a city slow down in the rain is half the charm.",
      "Head straight for hot street food": "Monsoon cravings hit fast—pakoras, momos, or hot soup?",
    },
  },
  {
    id: "daily",
    kind: "daily",
    tag: "DAILY QUESTION",
    question: "What little thing turns an ordinary Tuesday around?",
    vibeTag: "Everyday joy",
    options: [
      "An unexpected song on shuffle",
      "Someone remembering a tiny detail",
      "Golden evening light on the commute",
      "A voice note that makes you laugh",
      "Catching a quiet hour with zero pings",
    ],
    openerByOption: {
      "An unexpected song on shuffle": "What track instantly rescues a flat Tuesday?",
      "Someone remembering a tiny detail": "Being remembered in small ways says everything. What's a detail people rarely notice?",
      "Golden evening light on the commute": "That 6 PM light changes the whole mood of the day.",
      "A voice note that makes you laugh": "Voice notes > dry texts. Are you a 30-second or 4-minute voice note person?",
      "Catching a quiet hour with zero pings": "An uninterrupted hour on a weekday feels like luxury.",
    },
  },
];

export function FeatureShowcase() {
  const { state, setDeckAnswer, setScenarioAnswer, setDailyQuestion } = useStore();
  const [activeIndex, setActiveIndex] = useState(0);
  const [customDraft, setCustomDraft] = useState("");
  const [yourVote, setYourVote] = useState<"yes" | "no">("yes");
  const [theirVote, setTheirVote] = useState<"yes" | "no">("yes");
  const [activeBeat, setActiveBeat] = useState(0);

  const ritualBeats = [
    {
      num: "01",
      title: "Shared wavelength",
      short: "Answer a few prompts so the room starts warm.",
      detail: "Your private answers match you with someone who shares your rhythm before either of you sees a photo.",
      badge: "9:00 PM IST — MATCHING",
      caption: "Compatibility before swiping.",
    },
    {
      num: "02",
      title: "Veiled 7-min room",
      short: "Text or blurred video, anonymous by default.",
      detail: "Seven focused minutes with no endless scroll. Contact details stay protected while the chemistry builds.",
      badge: "9:00 PM IST — VEILED",
      caption: "Conversation before photos.",
    },
    {
      num: "03",
      title: "Mutual-only reveal",
      short: "Profiles open only when both people say yes.",
      detail: "Independent voting means zero rejection exposure. Say yes together and the veil lifts immediately.",
      badge: "9:07 PM IST — REVEAL",
      caption: "Two yesses unlock everything.",
    },
  ] as const;

  const activeCard = studioCards[activeIndex];

  function selectedOption(card: StudioCard) {
    if (card.kind === "deck") {
      return state.wavelength.deck[card.id] ?? card.options[0];
    }
    if (card.kind === "scenario") {
      return state.wavelength.scenarios[card.id] ?? card.options[0];
    }
    return state.wavelength.dailyQuestion || card.options[0];
  }

  function pick(card: StudioCard, option: string) {
    if (card.kind === "deck") setDeckAnswer(card.id, option);
    else if (card.kind === "scenario") setScenarioAnswer(card.id, option);
    else setDailyQuestion(option);
  }

  function commitCustom(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = customDraft.trim();
    if (!trimmed) return;
    pick(activeCard, trimmed);
    setCustomDraft("");
  }

  const currentSelection = selectedOption(activeCard);
  const isCustomSelection = !activeCard.options.includes(currentSelection);
  const answeredCount = studioCards.filter((card) => {
    if (card.kind === "deck") return Boolean(state.wavelength.deck[card.id]);
    if (card.kind === "scenario") return Boolean(state.wavelength.scenarios[card.id]);
    return Boolean(state.wavelength.dailyQuestion);
  }).length;
  const resonancePct = 74 + answeredCount * 6;
  const openerText =
    activeCard.openerByOption[currentSelection] ??
    `Your answer "${currentSelection}" becomes a shared conversation starter when you pair at 9:00 PM.`;

  return (
    <div className="product-showcase portal-showcase" id="experience">
      {/* 0. Editorial 3D Human & Custom Motion Graphic Story Band */}
      <ScrollReveal variant="curtain">
        <section className="editorial-art-band panel" aria-label="How the nightly veil works">
          <div className="editorial-art-visual">
            <MotionArtCard
              src="/art/Animated_3D_character_in_veil.mp4"
              alt="Two 3D stylized strangers talking calmly across a frosted glass veil at night"
              badge={ritualBeats[activeBeat].badge}
              caption={ritualBeats[activeBeat].caption}
              aspect="square"
              floatMode="drift"
              priority
            />
          </div>

          <div className="editorial-art-copy">
            <div className="editorial-art-orbit-row band-reveal band-delay-2">
              <RitualOrbitGraphic />
              <div>
                <span className="meta">THE 9:00 PM RITUAL</span>
                <h2>Meet behind the veil before you ever trade names.</h2>
              </div>
            </div>

            <p className="lede band-reveal band-delay-3">
              {ritualBeats[activeBeat].detail}
            </p>

            <div className="editorial-beat-pills" role="tablist" aria-label="How it unfolds">
              {ritualBeats.map((beat, idx) => (
                <button
                  key={beat.num}
                  type="button"
                  role="tab"
                  aria-selected={activeBeat === idx}
                  className={`editorial-beat-item editorial-beat-btn ${activeBeat === idx ? "is-active" : ""}`}
                  onClick={() => setActiveBeat(idx)}
                  onMouseEnter={() => setActiveBeat(idx)}
                >
                  <span>{beat.num}</span>
                  <strong>{beat.title}</strong>
                  <small>{beat.short}</small>
                </button>
              ))}
            </div>
          </div>
        </section>
      </ScrollReveal>

      {/* 1. Concept A: Full-Width Live Booth Console */}
      <ScrollReveal variant="curtain">
        <LiveRoomBooth />
      </ScrollReveal>

      {/* 2. Interactive Wavelength Studio */}
      <ScrollReveal variant="rise">
        <section className="portal-carousel-section" aria-labelledby="expression-title">
        <div className="section-head">
          <div>
            <h2 id="expression-title">Pair on shared wavelength, not random roulette.</h2>
          </div>
          <Link className="btn-ghost" href="/wavelength">
            Open full deck &rarr;
          </Link>
        </div>

        <div className="wavelength-studio">
          {/* Left: Prompt Switcher + 5 Options + Custom Answer */}
          <div className="wavelength-studio-deck panel">
            <div className="wavelength-tabs" role="tablist" aria-label="Wavelength prompt categories">
              {studioCards.map((card, idx) => {
                const isSelected = idx === activeIndex;
                const hasAnswer =
                  card.kind === "deck"
                    ? Boolean(state.wavelength.deck[card.id])
                    : card.kind === "scenario"
                      ? Boolean(state.wavelength.scenarios[card.id])
                      : Boolean(state.wavelength.dailyQuestion);
                return (
                  <button
                    key={card.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    className={`wavelength-tab ${isSelected ? "is-active" : ""}`}
                    onClick={() => setActiveIndex(idx)}
                  >
                    {isSelected ? (
                      <motion.span
                        layoutId="wavelength-active-tab"
                        className="wavelength-tab-glide"
                        transition={{ type: "spring", stiffness: 420, damping: 32 }}
                        aria-hidden="true"
                      />
                    ) : null}
                    <span className="wavelength-tab-num">0{idx + 1}</span>
                    <strong className="wavelength-tab-title">{card.vibeTag}</strong>
                    {hasAnswer ? <i className="wavelength-tab-dot" aria-hidden="true" /> : null}
                  </button>
                );
              })}
            </div>

            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={activeCard.id}
                className="wavelength-active-prompt"
                role="tabpanel"
                initial={{ opacity: 0, x: 14, filter: "blur(3px)" }}
                animate={{ opacity: 1, x: 0, filter: "blur(0px)" }}
                exit={{ opacity: 0, x: -14, filter: "blur(3px)" }}
                transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              >
                <div className="wavelength-prompt-meta">
                  <span className="meta">{activeCard.tag}</span>
                  <span className="meta">{answeredCount}/{studioCards.length} synced to your profile</span>
                </div>
                <h3>{activeCard.question}</h3>

                <div className="wavelength-options-grid">
                  {activeCard.options.map((option) => (
                    <button
                      key={option}
                      type="button"
                      className="chip deck-option"
                      aria-pressed={currentSelection === option}
                      onClick={() => pick(activeCard, option)}
                    >
                      {option}
                    </button>
                  ))}
                  {isCustomSelection ? (
                    <button
                      type="button"
                      className="chip deck-option"
                      aria-pressed="true"
                      onClick={() => pick(activeCard, currentSelection)}
                    >
                      Custom: {currentSelection}
                    </button>
                  ) : null}
                </div>
              </motion.div>
            </AnimatePresence>

              <form className="wavelength-custom-form" onSubmit={commitCustom}>
                <input
                  type="text"
                  maxLength={70}
                  value={customDraft}
                  onChange={(e) => setCustomDraft(e.target.value)}
                  placeholder="Or type your own short answer…"
                  aria-label="Write your own wavelength answer"
                />
                <button type="submit" className="btn-ghost" disabled={!customDraft.trim()}>
                  Save pick
                </button>
              </form>
          </div>

          {/* Right: Live 9 PM Resonance & Icebreaker Preview */}
          <aside className="wavelength-studio-preview panel" aria-label="Live wavelength match preview">
            <div className="wavelength-preview-head">
              <span className="meta">9:00 PM ROOM PREVIEW</span>
              <span className="status-pill" data-tone="rose">
                <span className="status-pill-dot" aria-hidden="true" />
                {resonancePct}% wavelength overlap
              </span>
            </div>

            <div className="wavelength-preview-art">
              <MotionArtCard
                src="/art/Animated_boy_chatting_on_smartphone.mp4"
                alt="3D stylized person chatting on a phone with a warm, relaxed mood"
                badge="LIVE SIGNAL"
                aspect="wide"
                floatMode="breathe"
              />
            </div>

            <div className="wavelength-signal-meter" aria-hidden="true">
              <div className="wavelength-signal-fill" style={{ width: `${resonancePct}%` }} />
            </div>

            <div className="wavelength-picked-pill">
              <small>YOUR SIGNAL</small>
              <strong>{currentSelection}</strong>
            </div>

            <div className="wavelength-opener-box">
              <small>SHARED OPENER GENERATED AT 9:00 PM</small>
              <p>&ldquo;{openerText}&rdquo;</p>
            </div>

            <div className="wavelength-preview-foot">
              <span className="quiet">Private until mutual reveal. Only shared signals show.</span>
              <button
                type="button"
                className="btn-ghost"
                onClick={() => setActiveIndex((prev) => (prev + 1) % studioCards.length)}
              >
                Next prompt &rarr;
              </button>
            </div>
          </aside>
        </div>
      </section>
      </ScrollReveal>

      {/* 3. Interactive 2-Step Mutual Reveal Split */}
      <ScrollReveal variant="scale">
        <section className="after-room-feature" aria-labelledby="after-room-title">
        <div className="reveal-sandbox">
          <div
            className="reveal-visual reveal-characters-stage"
            data-outcome={yourVote === "yes" && theirVote === "yes" ? "mutual" : "quiet"}
          >
            <div className="reveal-shutter-left" aria-hidden="true" />
            <div className="reveal-shutter-right" aria-hidden="true" />
            <div className="reveal-char-card reveal-char-match">
              <video
                className="reveal-char-img"
                autoPlay
                muted
                loop
                playsInline
                preload="metadata"
                aria-label="Female character behind the veil"
              >
                <source src="/art/Female-Animated-Character.mp4" type="video/mp4" />
              </video>
              <span className="reveal-char-tag">
                {yourVote === "yes" && theirVote === "yes" ? "KAVYA" : "STRANGER"}
              </span>
            </div>

            <div className="reveal-veil-bridge" aria-hidden="true">
              <span className="reveal-bridge-line" />
              <span className="reveal-bridge-spark">
                {yourVote === "yes" && theirVote === "yes" ? "✦" : "—"}
              </span>
            </div>

            <div className="reveal-char-card reveal-char-you">
              <video
                className="reveal-char-img"
                autoPlay
                muted
                loop
                playsInline
                preload="metadata"
                aria-label="Male character silhouette"
              >
                <source src="/art/Male-Animated-Character.mp4" type="video/mp4" />
              </video>
              <span className="reveal-char-tag">YOU</span>
            </div>

            <p className="mutual-label">
              {yourVote === "yes" && theirVote === "yes"
                ? "TWO YESSES · VEIL LIFTS"
                : "CLOSED QUIETLY · ZERO EXPOSURE"}
            </p>
          </div>

          <div className="reveal-controls-grid">
            <div className="reveal-vote-group">
              <span className="meta">YOUR PRIVATE VOTE</span>
              <div className="reveal-vote-pills">
                <button
                  type="button"
                  className="chip"
                  aria-pressed={yourVote === "yes"}
                  onClick={() => setYourVote("yes")}
                >
                  Say Yes
                </button>
                <button
                  type="button"
                  className="chip"
                  aria-pressed={yourVote === "no"}
                  onClick={() => setYourVote("no")}
                >
                  Pass quietly
                </button>
              </div>
            </div>

            <div className="reveal-vote-group">
              <span className="meta">SIMULATE STRANGER</span>
              <div className="reveal-vote-pills">
                <button
                  type="button"
                  className="chip"
                  aria-pressed={theirVote === "yes"}
                  onClick={() => setTheirVote("yes")}
                >
                  They said Yes
                </button>
                <button
                  type="button"
                  className="chip"
                  aria-pressed={theirVote === "no"}
                  onClick={() => setTheirVote("no")}
                >
                  They passed
                </button>
              </div>
            </div>
          </div>

          <div className="reveal-outcome-card" aria-live="polite">
            {yourVote === "yes" && theirVote === "yes" ? (
              <>
                <div className="reveal-outcome-head">
                  <strong>Kavya, 25 · Bengaluru</strong>
                  <span className="status-pill" data-tone="rose">
                    <span className="status-pill-dot" aria-hidden="true" />
                    Unlocked
                  </span>
                </div>
                <p className="quiet">
                  Shared signal: &ldquo;{selectedOption(studioCards[0])}&rdquo;. Your private match thread is now open with no 7-minute timer.
                </p>
              </>
            ) : (
              <>
                <div className="reveal-outcome-head">
                  <strong>No unreturned Yes shown</strong>
                  <span className="status-pill">Private</span>
                </div>
                <p className="quiet">
                  {yourVote === "yes"
                    ? "You said Yes, they passed—so neither of you is notified. No rejection, no awkwardness."
                    : "You passed quietly. Their vote stays completely private and the room closes cleanly."}
                </p>
              </>
            )}
          </div>
        </div>

        <div className="after-room-copy">
          <h2 id="after-room-title">Two yesses lift the veil. One no closes it quietly.</h2>
          <p>
            Neither person ever sees an unreturned Yes. When you both choose Yes, full profiles, shared wavelength signals, and your private match thread unlock immediately.
          </p>
          <ol className="reveal-steps">
            <li>
              <span>01</span>
              <div>
                <strong>Independent vote</strong>
                <small>Private server-side decision—zero rejection exposure.</small>
              </div>
            </li>
            <li>
              <span>02</span>
              <div>
                <strong>Instant match inbox</strong>
                <small>Continue your seven-minute conversation without a timer.</small>
              </div>
            </li>
          </ol>
          <div className="reveal-cta-row">
            <Link className="btn-ghost" href="/reveal">
              Try full reveal flow &rarr;
            </Link>
          </div>
        </div>
      </section>
      </ScrollReveal>

      {/* 5. Back-Cover Conversion Anchor + Privacy Pillars */}
      <ScrollReveal variant="rise">
        <section className="portal-safety-section portal-backcover panel" aria-labelledby="safety-bar-title">
          <div className="backcover-cta-band">
            <div>
              <span className="meta">TONIGHT · 9:00 PM IST</span>
              <h2 className="backcover-headline">Show up at 9:00 PM. Leave the swiping behind.</h2>
            </div>
            <div className="actions">
              <Link className="btn backcover-cta-btn" href="/onboarding?next=waiting">
                Enter tonight&rsquo;s room &rarr;
              </Link>
              <Link className="btn-ghost" href="/instant">
                Try Instant Chat
              </Link>
            </div>
          </div>

          <div className="portal-safety-head">
            <div className="portal-safety-title-wrap">
              <SafetyPrismGraphic size={42} />
              <div>
                <span className="meta">PRIVACY BY DESIGN</span>
                <h2 id="safety-bar-title">Built to stay private until you both say yes.</h2>
              </div>
            </div>
            <Link className="btn-ghost" href="/safety">
              Safety &amp; Trust &rarr;
            </Link>
          </div>

        <div className="portal-safety-pillars">
          <article className="portal-safety-pillar">
            <span className="status-pill">
              <span className="status-pill-dot" aria-hidden="true" />
              Blurred by default
            </span>
            <p className="quiet">
              Video starts off and stays frosted until both people independently choose Yes.
            </p>
          </article>

          <article className="portal-safety-pillar">
            <span className="status-pill">
              <span className="status-pill-dot" aria-hidden="true" />
              Double-tap skip &amp; 1-tap report
            </span>
            <p className="quiet">
              Leave any room immediately or report mid-chat to end the session and lock reveal.
            </p>
          </article>

          <article className="portal-safety-pillar">
            <span className="status-pill">
              <span className="status-pill-dot" aria-hidden="true" />
              18+ &amp; city-level only
            </span>
            <p className="quiet">
              No GPS pins, no public feed, and contact details are held back inside the room.
            </p>
          </article>
        </div>
      </section>
      </ScrollReveal>
    </div>
  );
}
