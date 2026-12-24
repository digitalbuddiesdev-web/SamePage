"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { MinuteMarks } from "@/website/components/marks";
import { ReportDialog } from "@/website/components/report-dialog";
import { RoomMiniGame } from "@/website/components/room-minigame";
import { Sigil } from "@/website/components/sigil";
import { StatusPill } from "@/website/components/status-pill";
import { Composer, Transcript } from "@/website/components/transcript";
import { AnimatedSwitch } from "@/website/components/ui/animated-switch";
import { VeilIndicator } from "@/website/components/veil-indicator";
import { LiveKitVeiledStage } from "@/website/components/livekit-veiled-stage";
import { VideoStage } from "@/website/components/video-stage";
import { useToast } from "@/website/components/toast";
import { detectContactDetail } from "@/lib/safety";
import { prompts, roomMs } from "@/lib/sample";
import { remainingMs, useStore } from "@/lib/store";
import { formatClock } from "@/lib/time";

export function RoomScreen() {
  const router = useRouter();
  const { toast } = useToast();
  const { state, sessionUserId, partnerTyping, sendRoomMessage, endRoom, setRoomMode, skipStranger, beginRoom } = useStore();
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const [reportOpen, setReportOpen] = useState(false);
  const [confirmSkip, setConfirmSkip] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const { night } = state;
  const hasProfile = state.profile !== null;
  const inRoom = hasProfile && night.phase === "room";
  const roomMode = night.mode ?? "text";

  const sharedTopics = (state.profile?.interests ?? []).slice(0, 3);

  useEffect(() => {
    if (!hasProfile) {
      router.replace("/onboarding");
      return;
    }
    // A hard reload loses the in-memory night, so rehydrate from the server before bouncing.
    if (night.phase === "idle") {
      void beginRoom().then((found) => { if (!found) router.replace("/"); });
      return;
    }
    if (night.phase === "room") return;
    if (night.phase === "waiting") router.replace("/waiting");
    else if (night.phase === "reveal" || night.phase === "closed" || night.phase === "matched") router.replace("/reveal");
    else router.replace("/");
  }, [hasProfile, night.phase, beginRoom, router]);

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
    toast({ title: "Finding next stranger…", tone: "info" });
  }

  async function send() {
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
    setDraft("");
    setError("");
    const failure = await sendRoomMessage(text);
    if (failure) setError(failure);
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
            <span>Talking with <strong>Stranger</strong></span>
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

      {/* Main Room Console: Omegle Split in Video Mode, 2-Col Console in Text Mode */}
      {roomMode === "video" ? (
        <div className="omegle-split-layout">
          <div className="omegle-video-col">
            {state.night.roomId ? (
              <LiveKitVeiledStage
                roomName={`sp-room-${state.night.roomId}`}
                identity={sessionUserId || "room-guest"}
                displayName="You"
                partnerAlias="Stranger"
                blurPx={Math.max(4, 18 - night.messages.length * 2)}
              />
            ) : (
              <VideoStage
                layout="omegle-stack"
                messageCount={night.messages.length}
                roomId={null}
                strangerAlias="Stranger"
                typing={partnerTyping}
              />
            )}
          </div>

          <div className="panel room-chat-panel omegle-chat-col">
            <div className="omegle-room-timer-strip">
              <div className="room-timer-top">
                <span className="meta">7-MIN ROOM · {formatClock(left)} LEFT</span>
                <button className="btn" type="button" onClick={() => endRoom()}>
                  End &amp; decide &rarr;
                </button>
              </div>
              <div className="room-progress-bar" aria-hidden="true">
                <div className="room-progress-fill" style={{ width: `${progressPct}%` }} />
              </div>
              {sharedTopics.length > 0 ? (
                <div className="chips">
                  {sharedTopics.slice(0, 3).map((topic) => (
                    <span key={topic} className="chip" data-shared="true">
                      ✦ {topic}
                    </span>
                  ))}
                </div>
              ) : null}
            </div>

            <Transcript messages={night.messages} typing={partnerTyping} />

            <div className="omegle-icebreaker-row">
              <div className="chips">
                <button
                  type="button"
                  className="chip"
                  onClick={() => setDraft(prompts[Math.floor(Math.random() * prompts.length)])}
                >
                  ⚡ Try icebreaker
                </button>
                <RoomMiniGame onSendMove={(move) => sendRoomMessage(move)} />
              </div>
              <span className="meta">Contact details stay private</span>
            </div>

            {error ? <p className="error" role="alert">{error}</p> : null}

            <form
              className="omegle-composer-bar"
              onSubmit={(e) => {
                e.preventDefault();
                send();
              }}
            >
              <button
                type="button"
                className={`omegle-stop-btn ${confirmSkip ? "is-confirm" : ""}`}
                onClick={handleSkip}
              >
                <span>{confirmSkip ? "Really?" : "Skip"}</span>
                <small>New</small>
              </button>
              <input
                id="message"
                value={draft}
                onChange={(e) => {
                  setDraft(e.target.value);
                  if (error) setError("");
                }}
                placeholder="Write a message… (Enter to send)"
                autoComplete="off"
                maxLength={500}
              />
              <button type="submit" className="omegle-send-btn" disabled={!draft.trim()}>
                <span>Send</span>
                <small>Enter</small>
              </button>
            </form>
          </div>
        </div>
      ) : (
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

          {/* Right Stage: Live Chat Console */}
          <div className="room-console-stage">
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
      )}

      <ReportDialog open={reportOpen} onClose={() => setReportOpen(false)} />
    </section>
  );
}

