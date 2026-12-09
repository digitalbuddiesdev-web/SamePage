"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { MinuteMarks } from "@/components/marks";
import { ReportDialog } from "@/components/report-dialog";
import { Sigil } from "@/components/sigil";
import { StatusPill } from "@/components/status-pill";
import { Composer, Transcript } from "@/components/transcript";
import { AnimatedSwitch } from "@/components/ui/animated-switch";
import { VeilIndicator } from "@/components/veil-indicator";
import { VideoStage } from "@/components/video-stage";
import { getPartnerById, prompts, roomMs } from "@/lib/sample";
import { remainingMs, useStore } from "@/lib/store";
import { formatClock } from "@/lib/time";

function detectContactDetail(text: string): string | null {
  if (/[^\s@]+@[^\s@]+\.[^\s@]+/.test(text)) return "Email addresses stay hidden until you both say yes.";
  if (/(?:\+?\d[\s-]?){10,}/.test(text)) return "Phone numbers stay private until mutual reveal.";
  if (/https?:\/\/|instagram\.com|t\.me|wa\.me/i.test(text)) return "External links and handles are held back inside the room.";
  return null;
}

export function RoomScreen() {
  const router = useRouter();
  const { state, partnerTyping, sendRoomMessage, endRoom, setRoomMode, skipStranger } = useStore();
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const [reportOpen, setReportOpen] = useState(false);
  const [confirmSkip, setConfirmSkip] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const { night } = state;
  const hasProfile = state.profile !== null;
  const inRoom = hasProfile && night.phase === "room";
  const roomMode = night.mode ?? "text";

  const activePartner = getPartnerById(night.partnerId);
  const sharedTopics = state.profile
    ? state.profile.interests.filter((item) => activePartner.interests.includes(item))
    : [];

  useEffect(() => {
    if (!hasProfile) {
      router.replace("/onboarding");
      return;
    }
    if (night.phase === "room") return;
    if (night.phase === "waiting") router.replace("/waiting");
    else if (night.phase === "reveal" || night.phase === "closed" || night.phase === "matched") router.replace("/reveal");
    else router.replace("/");
  }, [hasProfile, night.phase, router]);

  useEffect(() => {
    if (!inRoom) return;
    const id = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(id);
  }, [inRoom]);

  const left = remainingMs(night.startedAt, night.ended, now);
  const elapsed = night.startedAt === null ? 0 : Math.min(roomMs, Math.max(0, now - night.startedAt));
  const progressPct = Math.round((elapsed / roomMs) * 100);

  useEffect(() => {
    if (inRoom && left === 0 && !night.ended) endRoom();
  }, [inRoom, left, night.ended, endRoom]);

  function handleSkip() {
    if (!confirmSkip) {
      setConfirmSkip(true);
      window.setTimeout(() => setConfirmSkip(false), 3200);
      return;
    }
    setConfirmSkip(false);
    setDraft("");
    setError("");
    skipStranger();
  }

  function send() {
    const text = draft.trim();
    if (!text) {
      setError("Write a message.");
      return;
    }
    const blocked = detectContactDetail(text);
    if (blocked) {
      setError(blocked);
      return;
    }
    sendRoomMessage(text);
    setDraft("");
    setError("");
  }

  if (!inRoom) return null;

  return (
    <section className="room-console-shell" aria-label="7-minute anonymous room">
      {/* Unified Dark-Glass Top Header */}
      <header className="room-console-head panel">
        <div className="room-head-left">
          <div className="room-head-badges">
            <StatusPill label={roomMode === "video" ? "VEILED VIDEO · LIVE" : "ANONYMOUS TEXT · LIVE"} tone="live" />
            <VeilIndicator />
          </div>
          <h1>{night.themeTitle}</h1>
          <div className="room-identity-inline">
            <Sigil />
            <span>Talking with <strong>Quiet Comet</strong></span>
          </div>
        </div>

        <div className="room-head-actions">
          <label className="switch-row-label" htmlFor="room-video-switch">
            <span>{roomMode === "video" ? "Veiled video" : "Text only"}</span>
            <AnimatedSwitch
              id="room-video-switch"
              size="md"
              checked={roomMode === "video"}
              onCheckedChange={(checked) => setRoomMode(checked ? "video" : "text")}
              ariaLabel="Toggle veiled video mode"
              onIcon="◉"
              offIcon="✎"
            />
          </label>
          <button type="button" className="btn-ghost" onClick={handleSkip}>
            {confirmSkip ? "Tap again to skip" : "Next stranger ↻"}
          </button>
          <button type="button" className="btn-danger" onClick={() => setReportOpen(true)}>
            Report
          </button>
        </div>
      </header>

      {/* Main 2-Column Room Console */}
      <div className="room-console-grid">
        {/* Left Sidebar: Countdown, Shared Signals & Conversation Starters */}
        <aside className="room-console-sidebar">
          <div className="panel room-timer-card">
            <div className="room-timer-top">
              <span className="meta">7-MINUTE CLOCK</span>
              <span className="meta">{progressPct}% elapsed</span>
            </div>
            <MinuteMarks elapsedMs={elapsed} running />
            <p className="remain">{formatClock(left)}</p>
            <div className="room-progress-bar" aria-hidden="true">
              <div className="room-progress-fill" style={{ width: `${progressPct}%` }} />
            </div>
            <p className="hint">
              Names and photos stay locked until both of you choose Yes at the end.
            </p>
            <button className="btn" type="button" onClick={() => endRoom()}>
              End &amp; decide now &rarr;
            </button>
          </div>

          {sharedTopics.length > 0 ? (
            <div className="panel room-shared-card" aria-label="Shared interests">
              <span className="meta">YOU BOTH LIKE</span>
              <ul className="chips">
                {sharedTopics.slice(0, 4).map((topic) => (
                  <li key={topic} className="chip" data-shared="true">
                    ✦ {topic}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="panel room-starters-card">
            <span className="meta">CONVERSATION STARTERS</span>
            <div className="room-starter-list" role="group" aria-label="Conversation starters">
              {prompts.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  className="room-starter-btn"
                  onClick={() => setDraft(prompt)}
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        </aside>

        {/* Right Stage: Optional Veiled Video + Live Chat Console */}
        <div className="room-console-stage">
          {roomMode === "video" ? (
            <VideoStage
              roomId={state.night.roomId}
              strangerAlias="Quiet Comet"
              typing={partnerTyping}
            />
          ) : null}

          <div className="panel room-chat-panel">
            <Transcript messages={night.messages} typing={partnerTyping} />
            <Composer
              id="message"
              label="Your message"
              value={draft}
              onChange={(val) => {
                setDraft(val);
                if (error) setError("");
              }}
              onSubmit={send}
              error={error}
            />
          </div>
        </div>
      </div>

      <ReportDialog open={reportOpen} onClose={() => setReportOpen(false)} />
    </section>
  );
}
