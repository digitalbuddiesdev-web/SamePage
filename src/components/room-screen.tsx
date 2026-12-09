"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { MinuteMarks } from "@/components/marks";
import { ReportDialog } from "@/components/report-dialog";
import { Sigil } from "@/components/sigil";
import { StatusPill } from "@/components/status-pill";
import { Composer, Transcript } from "@/components/transcript";
import { VeilIndicator } from "@/components/veil-indicator";
import { VideoStage } from "@/components/video-stage";
import { computeSharedSignals, getPartnerById, prompts, roomMs } from "@/lib/sample";
import { remainingMs, useStore } from "@/lib/store";
import { formatClock } from "@/lib/time";

function hasContact(text: string) {
  return (
    /[^\s@]+@[^\s@]+\.[^\s@]+/.test(text) ||
    /(?:\+?\d[\s-]?){10,}/.test(text) ||
    /https?:\/\/|instagram\.com|t\.me|wa\.me/i.test(text)
  );
}

export function RoomScreen() {
  const router = useRouter();
  const { state, partnerTyping, setRoomMode, sendRoomMessage, endRoom, skipStranger } = useStore();
  const { profile, night, wavelength } = state;
  const [now, setNow] = useState(() => Date.now());
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const [reportOpen, setReportOpen] = useState(false);
  const [confirmSkip, setConfirmSkip] = useState(false);

  const hasProfile = profile !== null;
  const phase = night.phase;
  const inRoom = hasProfile && phase === "room";
  const roomMode = night.mode ?? "text";
  const left = remainingMs(night.startedAt, night.ended, now);
  const elapsed = Math.max(0, roomMs - left);
  const activePartner = getPartnerById(night.partnerId);
  const sharedTopics = computeSharedSignals(profile, wavelength, activePartner);

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!hasProfile) {
      router.replace("/onboarding");
      return;
    }
    if (phase === "room") return;
    if (phase === "reveal" || phase === "closed" || phase === "matched") router.replace("/reveal");
    else if (phase === "waiting") router.replace("/waiting");
    else router.replace("/");
  }, [hasProfile, phase, router]);

  useEffect(() => {
    if (phase !== "room" || night.startedAt === null || night.ended) return;
    if (left > 0) return;
    endRoom();
  }, [phase, night.startedAt, night.ended, left, endRoom]);

  useEffect(() => {
    if (!confirmSkip) return;
    const reset = window.setTimeout(() => setConfirmSkip(false), 3500);
    return () => window.clearTimeout(reset);
  }, [confirmSkip]);

  function handleSkip() {
    if (!confirmSkip) {
      setConfirmSkip(true);
      return;
    }
    setConfirmSkip(false);
    skipStranger();
    router.replace("/waiting");
  }

  function send() {
    const text = draft.trim();
    if (!text) {
      setError("Enter a message before sending.");
      return;
    }
    if (hasContact(text)) {
      setError("Remove phone numbers, emails, or external links before sending.");
      return;
    }
    sendRoomMessage(text);
    setDraft("");
    setError("");
  }

  if (!inRoom) return null;

  return (
    <>
      <div className="section-head">
        <div className="stack">
          <StatusPill label={roomMode === "video" ? "VEILED VIDEO · LIVE" : "ANONYMOUS TEXT · LIVE"} tone="live" />
          <h1>{night.themeTitle}</h1>
        </div>
        <div className="mode-toggle" role="group" aria-label="Room communication mode">
          <button
            type="button"
            className="chip"
            aria-pressed={roomMode === "text"}
            onClick={() => setRoomMode("text")}
          >
            Text chat
          </button>
          <button
            type="button"
            className="chip"
            aria-pressed={roomMode === "video"}
            onClick={() => setRoomMode("video")}
          >
            Veiled video
          </button>
        </div>
      </div>

      <p className="lede">Seven minutes. No pressure. Just be curious.</p>

      <div className="room-meta-bar">
        <div className="room-identity">
          <Sigil />
          <span>Quiet Comet</span>
        </div>
        <VeilIndicator />
      </div>

      {sharedTopics.length > 0 ? (
        <div className="shared-topic-bar" aria-label="Shared interests">
          <span className="meta">YOU BOTH LIKE</span>
          <ul className="chips">
            {sharedTopics.slice(0, 3).map((topic) => (
              <li key={topic} className="chip" data-shared="true">
                {topic}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {roomMode === "video" ? (
        <VideoStage
          roomId={state.night.roomId}
          strangerAlias="Quiet Comet"
          typing={partnerTyping}
        />
      ) : null}

      <div className="room">
        <div className="room-side clock-block">
          <MinuteMarks elapsedMs={elapsed} running />
          <p className="remain">{formatClock(left)}</p>
          <p className="figure-label">remaining</p>
          <p className="hint">Switch to veiled video or skip to a new stranger anytime.</p>
          <div className="room-side-actions">
            <button
              className="btn-ghost"
              type="button"
              onClick={handleSkip}
            >
              {confirmSkip ? "Tap again to skip" : "Next stranger"}
            </button>
          </div>
        </div>
        <div>
          <Transcript messages={night.messages} typing={partnerTyping} />
          <details className="prompt-drawer">
            <summary>Need a conversation starter?</summary>
            <div className="stack" role="group" aria-label="Conversation starters">
              {prompts.map((prompt) => (
                <button key={prompt} type="button" className="prompt" onClick={() => setDraft(prompt)}>
                  {prompt}
                </button>
              ))}
            </div>
          </details>
          <Composer id="message" label="Your message" value={draft} onChange={setDraft} onSubmit={send} error={error} />
          <div className="room-actions">
            <button className="btn" type="button" onClick={() => endRoom()}>
              End &amp; decide
            </button>
            <button className="btn-ghost" type="button" onClick={handleSkip}>
              {confirmSkip ? "Really skip?" : "Skip stranger"}
            </button>
            <details className="safety-menu">
              <summary>Safety</summary>
              <button className="btn-danger" type="button" onClick={() => setReportOpen(true)}>
                Report room
              </button>
            </details>
          </div>
        </div>
      </div>
      <ReportDialog open={reportOpen} onClose={() => setReportOpen(false)} />
    </>
  );
}
