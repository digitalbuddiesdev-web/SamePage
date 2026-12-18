"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { MotionArtCard } from "@/website/components/art-showcase";
import { personalityDeck, scenarioPrompts, dailyQuestionPrompt, partner } from "@/lib/sample";
import { useStore } from "@/lib/store";

type GameStep =
  | {
      kind: "deck" | "scenario";
      id: string;
      category: string;
      prompt: string;
      options: readonly string[];
    }
  | {
      kind: "daily";
      id: string;
      category: string;
      prompt: string;
    };

export function WavelengthScreen() {
  const { state, setDeckAnswer, setScenarioAnswer, setDailyQuestion } = useStore();
  const [daily, setDaily] = useState(state.wavelength.dailyQuestion);
  const [customDraft, setCustomDraft] = useState("");
  const [aiReflection, setAiReflection] = useState("");
  const [loadingAi, setLoadingAi] = useState(false);

  const steps: GameStep[] = useMemo(
    () => [
      ...personalityDeck.map((card) => ({
        kind: "deck" as const,
        id: card.id,
        category: "PERSONALITY DECK",
        prompt: card.prompt,
        options: card.options,
      })),
      ...scenarioPrompts.map((card) => ({
        kind: "scenario" as const,
        id: card.id,
        category: "SCENARIO ROOM",
        prompt: card.prompt,
        options: card.options,
      })),
      {
        kind: "daily" as const,
        id: dailyQuestionPrompt.id,
        category: "DAILY QUESTION",
        prompt: dailyQuestionPrompt.question,
      },
    ],
    []
  );

  const [stepIndex, setStepIndex] = useState(0);
  const [direction, setDirection] = useState<"next" | "prev">("next");
  const [viewMode, setViewMode] = useState<"game" | "overview">("game");
  const [justPicked, setJustPicked] = useState<string | null>(null);

  useEffect(() => {
    setDaily(state.wavelength.dailyQuestion);
  }, [state.wavelength.dailyQuestion]);

  const getStepAnswer = useCallback(
    (step: GameStep): string => {
      if (step.kind === "deck") return state.wavelength.deck[step.id] ?? "";
      if (step.kind === "scenario") return state.wavelength.scenarios[step.id] ?? "";
      return state.wavelength.dailyQuestion ?? "";
    },
    [state.wavelength]
  );

  const answeredCount = steps.filter((s) => Boolean(getStepAnswer(s).trim())).length;
  const progressPct = Math.round((answeredCount / steps.length) * 100);
  const currentStep = steps[stepIndex];
  const currentAnswer = getStepAnswer(currentStep);
  const isCustomAnswer =
    currentStep.kind !== "daily" &&
    Boolean(currentAnswer) &&
    !currentStep.options.includes(currentAnswer);
  const allComplete = answeredCount === steps.length;

  const goTo = useCallback(
    (nextIndex: number) => {
      const clamped = Math.max(0, Math.min(steps.length - 1, nextIndex));
      setDirection(clamped >= stepIndex ? "next" : "prev");
      setStepIndex(clamped);
      setJustPicked(null);
      setCustomDraft("");
    },
    [stepIndex, steps.length]
  );

  const handlePick = useCallback(
    (step: Extract<GameStep, { kind: "deck" | "scenario" }>, option: string) => {
      const trimmed = option.trim();
      if (!trimmed) return;
      if (step.kind === "deck") setDeckAnswer(step.id, trimmed);
      else setScenarioAnswer(step.id, trimmed);

      setJustPicked(trimmed);
      setCustomDraft("");
      window.setTimeout(() => {
        if (stepIndex < steps.length - 1) {
          setDirection("next");
          setStepIndex((i) => Math.min(steps.length - 1, i + 1));
          setJustPicked(null);
        }
      }, 260);
    },
    [setDeckAnswer, setScenarioAnswer, stepIndex, steps.length]
  );

  useEffect(() => {
    if (viewMode !== "game") return;
    function onKeyDown(e: KeyboardEvent) {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "TEXTAREA" || tag === "INPUT") return;
      if (e.key === "ArrowRight") {
        e.preventDefault();
        goTo(stepIndex + 1);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        goTo(stepIndex - 1);
      } else if (currentStep.kind !== "daily" && ["1", "2", "3", "4", "5"].includes(e.key)) {
        const idx = Number(e.key) - 1;
        const opt = currentStep.options[idx];
        if (opt) handlePick(currentStep, opt);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [viewMode, stepIndex, currentStep, goTo, handlePick]);

  async function askReflection() {
    const trimmed = daily.trim();
    if (!trimmed) return;
    setDailyQuestion(trimmed);
    setLoadingAi(true);
    setAiReflection("");
    try {
      const res = await fetch("/api/room/reply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "reflection",
          message: `Daily question: "${dailyQuestionPrompt.question}" Answer: "${trimmed}"`,
        }),
      });
      const data = (await res.json()) as { reply?: string };
      setAiReflection(data.reply || "That sounds like a real moment worth holding onto.");
    } catch {
      setAiReflection("That sounds like a real moment worth holding onto.");
    } finally {
      setLoadingAi(false);
    }
  }

  const collectedSignals = steps
    .map((s, idx) => ({
      index: idx,
      category: s.category,
      value: getStepAnswer(s),
      isCustom: s.kind !== "daily" && Boolean(getStepAnswer(s)) && !s.options.includes(getStepAnswer(s)),
    }))
    .filter((item) => item.value.trim().length > 0);

  const latestSignal = collectedSignals[collectedSignals.length - 1] ?? null;

  return (
    <div className="wave-game-page">
      <div className="page-art-header wave-header-card panel">
        <div className="wave-header-copy">
          <span className="meta">INTERACTIVE SIGNAL GAME · {answeredCount}/{steps.length}</span>
          <h1>Wavelength</h1>
          <p className="lede">
            Play through eight quick prompts or share your own answers. Nothing is public until a mutual yes—only shared overlap appears.
          </p>
        </div>

        <div className="wave-header-right">
          <div className="wave-mode-switch auth-mode-switch" role="tablist" aria-label="View mode" style={{ marginBottom: 0 }}>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === "game"}
              className={`auth-mode-btn ${viewMode === "game" ? "is-active" : ""}`}
              onClick={() => setViewMode("game")}
            >
              {viewMode === "game" ? (
                <motion.span
                  layoutId="wave-mode-glide"
                  className="auth-mode-glide"
                  transition={{ type: "spring", stiffness: 420, damping: 34 }}
                  aria-hidden="true"
                />
              ) : null}
              <span>Step-by-step</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === "overview"}
              className={`auth-mode-btn ${viewMode === "overview" ? "is-active" : ""}`}
              onClick={() => setViewMode("overview")}
            >
              {viewMode === "overview" ? (
                <motion.span
                  layoutId="wave-mode-glide"
                  className="auth-mode-glide"
                  transition={{ type: "spring", stiffness: 420, damping: 34 }}
                  aria-hidden="true"
                />
              ) : null}
              <span>View all ({answeredCount}/{steps.length})</span>
            </button>
          </div>
          <div className="page-art-thumb">
            <MotionArtCard
              src="/art/human-wavelength.jpg"
              alt="3D stylized person with headphones and a warm cup of chai surrounded by glowing floating shapes"
              aspect="square"
              floatMode="drift"
            />
          </div>
        </div>
      </div>

      {viewMode === "game" ? (
        <div className="wave-game-layout">
          {/* Main Interactive Stepper Stage */}
          <section className="wave-game-stage panel" aria-label="Wavelength step by step game">
            {/* Step Progress Track */}
            <div className="wave-progress-top">
              <div className="wave-step-dots" role="tablist" aria-label="Question steps">
                {steps.map((s, idx) => {
                  const done = Boolean(getStepAnswer(s).trim());
                  const active = idx === stepIndex;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      aria-label={`Step ${idx + 1}: ${s.category}`}
                      className={`wave-step-dot ${active ? "is-active" : ""} ${done ? "is-done" : ""}`}
                      onClick={() => goTo(idx)}
                    >
                      <span>0{idx + 1}</span>
                    </button>
                  );
                })}
              </div>
              <span className="meta">{progressPct}% calibrated</span>
            </div>

            <div className="wave-progress-bar" aria-hidden="true">
              <div className="wave-progress-fill" style={{ width: `${Math.max(8, progressPct)}%` }} />
            </div>

            {/* Animated Card Keyed by stepIndex via Framer Motion */}
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={currentStep.id}
                className="wave-card-frame"
                initial={{ opacity: 0, x: direction === "next" ? 28 : -28, filter: "blur(4px)" }}
                animate={{ opacity: 1, x: 0, filter: "blur(0px)" }}
                exit={{ opacity: 0, x: direction === "next" ? -28 : 28, filter: "blur(4px)" }}
                transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
              >
              <div className="wave-card-meta">
                <span className="status-pill" data-tone="rose">
                  <span className="status-pill-dot" aria-hidden="true" />
                  {currentStep.category}
                </span>
                <span className="meta">
                  Question {stepIndex + 1} of {steps.length}
                </span>
              </div>

              <h2 className="wave-card-question">{currentStep.prompt}</h2>

              {currentStep.kind !== "daily" ? (
                <>
                  <div className="wave-choice-stack" role="radiogroup" aria-label={currentStep.prompt}>
                    {currentStep.options.map((option, idx) => {
                      const selected = currentAnswer === option;
                      const pulse = justPicked === option;
                      return (
                        <button
                          key={option}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          className={`wave-choice-btn ${selected ? "is-selected" : ""} ${pulse ? "is-pulsing" : ""}`}
                          onClick={() => handlePick(currentStep, option)}
                        >
                          <span className="wave-choice-key">{idx + 1}</span>
                          <span className="wave-choice-text">{option}</span>
                          <span className="wave-choice-check" aria-hidden="true">
                            {selected ? "✦" : "→"}
                          </span>
                        </button>
                      );
                    })}
                    {isCustomAnswer ? (
                      <div className="wave-choice-btn is-selected">
                        <span className="wave-choice-key">✎</span>
                        <span className="wave-choice-text">Your answer: {currentAnswer}</span>
                        <span className="wave-choice-check" aria-hidden="true">✦</span>
                      </div>
                    ) : null}
                  </div>

                  <form
                    className="wave-custom-form"
                    onSubmit={(e) => {
                      e.preventDefault();
                      handlePick(currentStep, customDraft);
                    }}
                  >
                    <input
                      type="text"
                      maxLength={80}
                      value={customDraft}
                      onChange={(e) => setCustomDraft(e.target.value)}
                      placeholder="Or write your own answer…"
                      aria-label="Write your own answer for this prompt"
                    />
                    <button type="submit" className="btn-ghost" disabled={!customDraft.trim()}>
                      Save answer
                    </button>
                  </form>
                </>
              ) : (
                <div className="wave-daily-box">
                  <div className="field">
                    <label htmlFor="daily-answer">Your answer</label>
                    <textarea
                      id="daily-answer"
                      value={daily}
                      onChange={(e) => setDaily(e.target.value)}
                      onBlur={() => setDailyQuestion(daily.trim())}
                      maxLength={220}
                      placeholder={dailyQuestionPrompt.placeholder}
                    />
                  </div>
                  <div className="wave-daily-quick">
                    {[
                      "An unexpected old song on shuffle",
                      "Hot filter coffee during evening rain",
                      "Someone remembering a tiny detail",
                    ].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        className="chip"
                        aria-pressed={daily === preset}
                        onClick={() => {
                          setDaily(preset);
                          setDailyQuestion(preset);
                        }}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                  <div className="actions">
                    <button
                      className="btn"
                      type="button"
                      onClick={askReflection}
                      disabled={!daily.trim() || loadingAi}
                    >
                      {loadingAi ? "Reflecting…" : "Save & preview opener"}
                    </button>
                  </div>
                  {aiReflection ? (
                    <div className="ai-reflection wave-reflection-in" aria-live="polite">
                      <p className="meta">9:00 PM OPENER PREVIEW</p>
                      <p>{aiReflection}</p>
                    </div>
                  ) : null}
                </div>
              )}
              </motion.div>
            </AnimatePresence>

            <div className="wave-nav-footer">
              <button
                type="button"
                className="btn-ghost"
                disabled={stepIndex === 0}
                onClick={() => goTo(stepIndex - 1)}
              >
                &larr; Previous
              </button>
              <span className="quiet wave-kbd-hint">Keys 1–5 to pick · &larr;/&rarr; to step</span>
              <button
                type="button"
                className="btn-ghost"
                disabled={stepIndex === steps.length - 1}
                onClick={() => goTo(stepIndex + 1)}
              >
                {currentAnswer ? "Next →" : "Skip for now →"}
              </button>
            </div>
          </section>

          {/* Live Signal Backpack / Completion Card */}
          <aside
            className="wave-signal-sidebar panel"
            data-calibrated={allComplete ? "true" : undefined}
            aria-label="Your collected wavelength signals"
          >
            <div className="wave-sidebar-head">
              <span className="meta">YOUR SIGNAL STACK</span>
              <span className="status-pill" data-tone={allComplete ? "rose" : undefined}>
                <span className="status-pill-dot" aria-hidden="true" />
                {allComplete ? "Ready for 9 PM" : `${steps.length - answeredCount} left`}
              </span>
            </div>

            {latestSignal ? (
              <div className="wave-icebreaker-preview">
                <small>9:00 PM ICEBREAKER SPARK</small>
                <p>
                  &ldquo;You both resonate with <strong>{latestSignal.value}</strong> — easy place to start at 9:00 PM.&rdquo;
                </p>
              </div>
            ) : null}

            {collectedSignals.length > 0 ? (
              <ul className="wave-collected-list">
                {collectedSignals.map((sig) => (
                  <li key={`${sig.index}-${sig.category}`}>
                    <button
                      type="button"
                      className="wave-collected-item wave-collected-btn"
                      onClick={() => goTo(sig.index)}
                    >
                      <div className="wave-collected-top">
                        <small>0{sig.index + 1} · {sig.category}</small>
                        {sig.isCustom ? <span className="wave-custom-badge">Custom</span> : null}
                      </div>
                      <strong>{sig.value}</strong>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="quiet">
                Pick any card or write your own answer to build your private compatibility signals.
              </p>
            )}

            <div className="wave-sidebar-foot">
              {allComplete ? (
                <div className="wave-complete-banner">
                  <strong>Wavelength calibrated ✦</strong>
                  <p className="quiet">
                    Sample match like {partner.name} can now pair on your shared answers at 9:00 PM IST.
                  </p>
                  <Link className="btn" href={state.profile ? "/waiting" : "/onboarding?next=waiting"}>
                    {state.profile ? "Enter tonight's queue" : "Build profile to enter"}
                  </Link>
                </div>
              ) : (
                <p className="quiet">
                  Click any saved signal above to jump back and edit it anytime.
                </p>
              )}
            </div>
          </aside>
        </div>
      ) : (
        <div className="wave-overview-grid">
          {steps.map((s, idx) => {
            const ans = getStepAnswer(s);
            const isCustom = s.kind !== "daily" && Boolean(ans) && !s.options.includes(ans);
            return (
              <article key={s.id} className="panel wave-overview-card">
                <div className="wave-card-meta">
                  <span className="meta">0{idx + 1} · {s.category}</span>
                  <button
                    type="button"
                    className="feature-link"
                    onClick={() => {
                      setStepIndex(idx);
                      setViewMode("game");
                    }}
                  >
                    Play card &rarr;
                  </button>
                </div>
                <h3>{s.prompt}</h3>
                {s.kind !== "daily" ? (
                  <div className="choice-chips">
                    {s.options.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        className={ans === opt ? "chip chip-on" : "chip"}
                        onClick={() =>
                          s.kind === "deck" ? setDeckAnswer(s.id, opt) : setScenarioAnswer(s.id, opt)
                        }
                      >
                        {opt}
                      </button>
                    ))}
                    {isCustom ? (
                      <span className="chip chip-on">Custom: {ans}</span>
                    ) : null}
                  </div>
                ) : (
                  <p className="quiet">{daily || "Not answered yet."}</p>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
