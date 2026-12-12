"use client";

import Link from "next/link";
import { FormEvent, useEffect, useRef, useState } from "react";
import { AnimatedSwitch } from "@/components/ui/animated-switch";

type DemoMsg = {
  id: string;
  from: "them" | "you";
  text: string;
};

type DemoPersona = {
  alias: string;
  aura: "rose" | "indigo";
  topics: string[];
  opening: string;
  fallbackReply: string;
};

const demoPersonas: DemoPersona[] = [
  {
    alias: "Quiet Comet",
    aura: "rose",
    topics: ["Night walks", "Old film songs", "Filter coffee"],
    opening: "Glad we matched on night walks and old film songs. How’s your evening going?",
    fallbackReply: "That’s genuinely refreshing—most dating apps never get past ‘hey’.",
  },
  {
    alias: "Monsoon Echo",
    aura: "indigo",
    topics: ["Street food", "Live music", "Late drives"],
    opening: "Evening! Seven minutes on the clock—skip small talk or start slow?",
    fallbackReply: "Love that energy. Definitely feels easier talking without a profile photo staring back.",
  },
];

const replyOptions = [
  { tag: "Music", prompt: "What’s your go-to 9 PM song?", reply: "Old Kishore Kumar on a quiet drive—or Prateek Kuhad when it rains." },
  { tag: "Food", prompt: "Best late-night street food in your city?", reply: "Hands down hot bun maska and cutting chai past 10 PM." },
  { tag: "Honest", prompt: "What made you skip swiping tonight?", reply: "Honestly? Tired of judging someone in two seconds from three photos." },
  { tag: "Banter", prompt: "Plan everything or see where the night goes?", reply: "Plan the first hour, improvise the rest. Best of both worlds." },
  { tag: "Deep", prompt: "What little thing turns a rough day around?", reply: "A good conversation where nobody is checking their phone." },
  { tag: "Guardrail", prompt: "Text me at 9876543210", reply: "" },
] as const;

function hasContact(text: string) {
  return (
    /[^\s@]+@[^\s@]+\.[^\s@]+/.test(text) ||
    /(?:\+?\d[\s-]?){10,}/.test(text) ||
    /https?:\/\/|instagram\.com|t\.me|wa\.me/i.test(text)
  );
}

function formatClock(seconds: number) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function LiveRoomBooth() {
  const [personaIdx, setPersonaIdx] = useState(0);
  const [mode, setMode] = useState<"video" | "text">("video");
  const [blurLevel, setBlurLevel] = useState(22);
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const [skipping, setSkipping] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(414);
  const [messages, setMessages] = useState<DemoMsg[]>([
    { id: "init-0", from: "them", text: demoPersonas[0].opening },
  ]);
  const [typing, setTyping] = useState(false);
  const [draft, setDraft] = useState("");
  const [guardrailError, setGuardrailError] = useState<string | null>(null);
  const [usedPrompts, setUsedPrompts] = useState<string[]>([]);
  const timersRef = useRef<number[]>([]);
  const transcriptRef = useRef<HTMLDivElement>(null);

  const persona = demoPersonas[personaIdx];
  const activeMinuteIndex = Math.min(6, Math.floor((420 - secondsLeft) / 60));
  const exchangeCount = messages.filter((m) => m.from === "you").length;
  const warmthPct = Math.min(100, 22 + exchangeCount * 26);

  function clearTimers() {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }

  useEffect(() => {
    if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => (prev <= 1 ? 420 : prev - 1));
    }, 1000);
    return () => {
      window.clearInterval(id);
      clearTimers();
    };
  }, []);

  useEffect(() => {
    if (messages.length <= 1 && !typing) return;
    const box = transcriptRef.current;
    if (box) box.scrollTop = box.scrollHeight;
  }, [messages.length, typing]);

  function pushUserMessage(text: string, scriptedReply?: string) {
    const trimmed = text.trim();
    if (!trimmed || typing) return;
    if (hasContact(trimmed)) {
      setGuardrailError("Blocked by privacy veil: phone numbers, emails, and links stay out of the anonymous room.");
      return;
    }
    setGuardrailError(null);
    setMessages((prev) => [...prev.slice(-4), { id: `u-${Date.now()}`, from: "you", text: trimmed }]);
    setTyping(true);
    const reply = scriptedReply || persona.fallbackReply;
    timersRef.current.push(
      window.setTimeout(() => {
        setTyping(false);
        setMessages((prev) => [...prev.slice(-4), { id: `t-${Date.now()}`, from: "them", text: reply }]);
      }, 900),
    );
  }

  function handleOptionClick(item: (typeof replyOptions)[number]) {
    if (item.tag === "Guardrail") {
      setDraft(item.prompt);
      setGuardrailError("Blocked by privacy veil: phone numbers, emails, and links stay out of the anonymous room.");
      return;
    }
    if (usedPrompts.includes(item.prompt) || typing) return;
    setUsedPrompts((prev) => [...prev, item.prompt]);
    pushUserMessage(item.prompt, item.reply);
  }

  function handleFormSubmit(event: FormEvent) {
    event.preventDefault();
    if (!draft.trim()) return;
    const text = draft;
    if (!hasContact(text)) setDraft("");
    pushUserMessage(text);
  }

  function handleSkip() {
    if (skipping) return;
    clearTimers();
    setTyping(false);
    setGuardrailError(null);
    setSkipping(true);
    timersRef.current.push(
      window.setTimeout(() => {
        const nextIdx = (personaIdx + 1) % demoPersonas.length;
        setPersonaIdx(nextIdx);
        setUsedPrompts([]);
        setSecondsLeft(420);
        setMessages([{ id: `skip-${Date.now()}`, from: "them", text: demoPersonas[nextIdx].opening }]);
        setSkipping(false);
      }, 620),
    );
  }

  return (
    <section className="booth-section" aria-labelledby="mystery-title">
      {/* Top Editorial Header Bar */}
      <div className="booth-head">
        <div className="booth-head-copy">
          <h2 id="mystery-title">Try the room before 9:00 PM.</h2>
          <p className="lede">
            Switch between veiled video and text, send a prompt or your own line, or test the privacy guardrail live.
          </p>
        </div>
        <div className="booth-head-controls">
          <label className="switch-row-label" htmlFor="booth-video-switch">
            <span>{mode === "video" ? "Veiled video" : "Text only"}</span>
            <AnimatedSwitch
              id="booth-video-switch"
              size="md"
              checked={mode === "video"}
              onCheckedChange={(checked) => setMode(checked ? "video" : "text")}
              ariaLabel="Toggle veiled video mode"
              onIcon="◉"
              offIcon="✎"
            />
          </label>
          <button type="button" className="btn-ghost" onClick={handleSkip} disabled={skipping}>
            {skipping ? "Pairing…" : "Skip stranger ↻"}
          </button>
        </div>
      </div>

      {/* Full-Width 3-Column Interactive Console */}
      <div
        className="booth-console"
        data-mode={mode}
        data-skipping={skipping ? "true" : undefined}
        data-warmth={warmthPct >= 75 ? "high" : "calm"}
      >
        {skipping ? (
          <div className="booth-skip-veil" role="status" aria-live="polite">
            <span className="status-pill" data-tone="primary">
              <span className="status-pill-dot" aria-hidden="true" />
              Pairing next stranger…
            </span>
          </div>
        ) : null}

        {/* Left Rail: Veiled Video Stage */}
        <div className="booth-video-rail" aria-hidden={mode === "text"}>
          <div
            className="booth-video-tile booth-video-stranger"
            data-aura={persona.aura}
            data-speaking={typing ? "true" : undefined}
            data-lifted={blurLevel === 0 ? "true" : undefined}
          >
            <video
              className="booth-character-feed booth-character-breathe"
              autoPlay
              muted
              loop
              playsInline
              preload="metadata"
              aria-label={`${persona.alias} behind the veil`}
              style={{ filter: `blur(${Math.round(blurLevel * 0.72)}px) saturate(${blurLevel === 0 ? 1.04 : 1.1})` }}
            >
              <source src={persona.aura === "indigo" ? "/art/Male-Animated-Character.mp4" : "/art/Female-Animated-Character.mp4"} type="video/mp4" />
            </video>
            <div
              className="booth-veil-frost"
              style={{ opacity: Number((blurLevel / 28).toFixed(2)) }}
              aria-hidden="true"
            />
            <div className="booth-aura-ring" aria-hidden="true" />
            <div className="booth-video-overlay">
              <span className="booth-video-label">
                {persona.alias} · {blurLevel === 0 ? "Clear" : blurLevel >= 18 ? "Heavy veil" : "Soft veil"}
              </span>
              <div className={`booth-wave ${typing ? "is-speaking" : ""}`} aria-hidden="true">
                <span /><span /><span /><span /><span />
              </div>
            </div>
          </div>

          <div
            className="booth-video-tile booth-video-you"
            data-speaking={micOn ? "true" : undefined}
            data-lifted={camOn && blurLevel === 0 ? "true" : undefined}
          >
            <video
              className="booth-character-feed booth-character-you booth-character-breathe"
              autoPlay
              muted
              loop
              playsInline
              preload="metadata"
              aria-label="Your character behind the veil"
              style={{
                filter: `blur(${camOn ? Math.round(blurLevel * 0.72) : 20}px)`,
                opacity: camOn ? 0.96 : 0.42,
              }}
            >
              <source src="/art/Male-Animated-Character.mp4" type="video/mp4" />
            </video>
            <div
              className="booth-veil-frost"
              style={{ opacity: camOn ? Number((blurLevel / 28).toFixed(2)) : 0.85 }}
              aria-hidden="true"
            />
            <div className="booth-aura-ring" aria-hidden="true" />
            <div className="booth-video-overlay">
              <span className="booth-video-label">
                You · {camOn ? (blurLevel === 0 ? "Veil lifted" : `Blur ${blurLevel}px`) : "Cam off"}
              </span>
              <div className="booth-mini-controls">
                <button
                  type="button"
                  className="booth-mini-pill"
                  aria-pressed={micOn}
                  onClick={() => setMicOn((v) => !v)}
                >
                  {micOn ? "Mic on" : "Muted"}
                </button>
                <button
                  type="button"
                  className="booth-mini-pill"
                  aria-pressed={camOn}
                  onClick={() => setCamOn((v) => !v)}
                >
                  {camOn ? "Cam on" : "Cam off"}
                </button>
              </div>
            </div>
          </div>

          <div className="booth-veil-controls">
            <label className="booth-blur-slider">
              <span className="meta">
                VEIL · {blurLevel === 0 ? "LIFTED" : blurLevel >= 18 ? "HEAVY" : "SOFT"}
              </span>
              <input
                type="range"
                min={0}
                max={28}
                value={blurLevel}
                onChange={(e) => setBlurLevel(Number(e.target.value))}
              />
            </label>
            <div className="booth-veil-presets" role="group" aria-label="Veil strength presets">
              <button
                type="button"
                className="booth-mini-pill"
                aria-pressed={blurLevel >= 18}
                onClick={() => setBlurLevel(24)}
              >
                Heavy
              </button>
              <button
                type="button"
                className="booth-mini-pill"
                aria-pressed={blurLevel > 0 && blurLevel < 18}
                onClick={() => setBlurLevel(10)}
              >
                Soft
              </button>
              <button
                type="button"
                className="booth-mini-pill"
                aria-pressed={blurLevel === 0}
                onClick={() => setBlurLevel(0)}
              >
                Lift veil
              </button>
            </div>
          </div>
        </div>

        {/* Center Stage: Live Transcript + 6 Reply Options + Real Input */}
        <div className="booth-chat-stage">
          <div className="booth-chat-top">
            <span className="room-demo-live-badge">
              <span className="room-demo-dot" aria-hidden="true" />
              {persona.alias.toUpperCase()} · {mode === "video" ? "VIDEO + TEXT" : "TEXT ONLY"}
            </span>
            <span className="meta">Identity veiled</span>
          </div>

          <div ref={transcriptRef} className="booth-transcript" aria-live="polite">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`demo-message demo-msg-enter ${msg.from === "you" ? "your-demo-message" : ""}`}
              >
                {msg.text}
              </div>
            ))}
            {typing ? (
              <div className="demo-message demo-typing-msg" aria-label="Stranger is typing">
                <span className="typing-dots" aria-hidden="true">
                  <span /><span /><span />
                </span>
              </div>
            ) : null}
          </div>

          <div className="booth-options-grid" role="group" aria-label="Try sending a reply">
            {replyOptions.map((item) => {
              const isGuardrail = item.tag === "Guardrail";
              return (
                <button
                  key={item.prompt}
                  type="button"
                  className={`booth-option-chip ${isGuardrail ? "booth-option-guardrail" : ""}`}
                  disabled={typing || (!isGuardrail && usedPrompts.includes(item.prompt))}
                  onClick={() => handleOptionClick(item)}
                >
                  <span className="booth-option-tag">{item.tag}</span>
                  <span>{item.prompt}</span>
                </button>
              );
            })}
          </div>

          <form className="booth-composer" onSubmit={handleFormSubmit}>
            <input
              type="text"
              value={draft}
              onChange={(e) => {
                setDraft(e.target.value);
                if (guardrailError) setGuardrailError(null);
              }}
              placeholder="Type your own reply—or try typing a phone number…"
              aria-label="Try typing a message in the demo room"
              aria-invalid={guardrailError ? true : undefined}
              maxLength={220}
            />
            <button type="submit" className="btn booth-send-btn" disabled={typing}>
              Send
            </button>
          </form>
          {guardrailError ? (
            <p className="error booth-error" role="alert">{guardrailError}</p>
          ) : null}
        </div>

        {/* Right Rail: 7-Min Dial, Shared Topics & Warmth Meter */}
        <aside className="booth-meta-rail" aria-label="Room status">
          <div className="booth-clock-card">
            <span className="meta">RITUAL CLOCK</span>
            <p className="booth-clock-value">{formatClock(secondsLeft)}</p>
            <div className="room-demo-foot" aria-hidden="true">
              {Array.from({ length: 7 }, (_, i) => (
                <span
                  key={i}
                  data-state={i < activeMinuteIndex ? "done" : i === activeMinuteIndex ? "now" : "ahead"}
                />
              ))}
            </div>
          </div>

          <div className="booth-topics-card">
            <span className="meta">MATCHED ON</span>
            <ul className="chips">
              {persona.topics.map((topic) => (
                <li key={topic} className="chip" data-shared="true">
                  {topic}
                </li>
              ))}
            </ul>
          </div>

          <div className="booth-warmth-card">
            <div className="booth-warmth-head">
              <span className="meta">CHEMISTRY WARMTH</span>
              <span className="meta">{warmthPct}%</span>
            </div>
            <div className="booth-warmth-bar" aria-hidden="true">
              <span style={{ width: `${warmthPct}%` }} />
            </div>
            <p className="hint">
              {exchangeCount === 0
                ? "Tap any reply chip to feel how the room flows."
                : exchangeCount < 2
                  ? "Good start—send another line to warm up the room."
                  : "Strong spark. Ready to try the real 9 PM room?"}
            </p>
            {exchangeCount >= 1 ? (
              <Link className="btn booth-reveal-cta" href="/onboarding">
                Join tonight’s room &rarr;
              </Link>
            ) : null}
          </div>
        </aside>
      </div>
    </section>
  );
}
