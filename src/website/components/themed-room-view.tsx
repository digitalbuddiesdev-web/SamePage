"use client";

import Image from "next/image";
import Link from "next/link";
import { FormEvent, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CURATED_ROOMS, type CuratedRoom } from "@/lib/rooms";
import { detectContactDetail, sanitizePlainText } from "@/lib/safety";
import { playChime } from "@/lib/sound";
import { RoomAmbientGraphic, RoomIcon } from "@/website/components/room-graphics";

type RoomMsg = {
  id: string;
  from: "host" | "you";
  text: string;
};

export function ThemedRoomView({ room }: { room: CuratedRoom }) {
  const [messages, setMessages] = useState<RoomMsg[]>([
    { id: "open-0", from: "host", text: room.openingLine },
  ]);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [typing, setTyping] = useState(false);
  const [replyIdx, setReplyIdx] = useState(0);
  const transcriptRef = useRef<HTMLDivElement>(null);

  function sendMessage(raw: string) {
    const clean = sanitizePlainText(raw, 260);
    if (!clean || typing) return;
    if (detectContactDetail(clean)) {
      setError("Privacy veil active: phone numbers, emails, and links stay out of themed rooms.");
      return;
    }
    setError(null);
    setDraft("");
    setMessages((prev) => [...prev.slice(-12), { id: `you-${Date.now()}`, from: "you", text: clean }]);
    playChime("message");
    setTyping(true);

    window.setTimeout(() => {
      const nextReply = room.replies[replyIdx % room.replies.length];
      setReplyIdx((n) => n + 1);
      setTyping(false);
      setMessages((prev) => [...prev.slice(-12), { id: `host-${Date.now()}`, from: "host", text: nextReply }]);
      if (transcriptRef.current) {
        transcriptRef.current.scrollTop = transcriptRef.current.scrollHeight;
      }
    }, 820);
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    sendMessage(draft);
  }

  return (
    <div
      className="tr-page"
      data-room={room.slug}
      style={
        {
          "--tr-accent": room.accent,
          "--tr-accent-soft": room.accentSoft,
        } as React.CSSProperties
      }
    >
      {/* Room Hero Banner */}
      <section className="tr-hero panel">
        <RoomAmbientGraphic accent={room.accent} accentSoft={room.accentSoft} />
        <div className="tr-hero-media">
          <Image
            src={room.image}
            alt={room.imageAlt}
            fill
            sizes="100vw"
            className="tr-hero-img"
            priority
          />
          <div className="tr-hero-scrim" aria-hidden="true" />
        </div>

        <div className="tr-hero-content">
          <Link href="/" className="tr-back-link">
            &larr; All rooms
          </Link>

          <div className="tr-hero-main">
            <RoomIcon slug={room.slug} size={58} />
            <div className="tr-hero-copy">
              <span className="tr-eyebrow">{room.eyebrow}</span>
              <h1>{room.name}</h1>
              <p className="tr-tagline">{room.description}</p>
            </div>
          </div>

          <div className="tr-meta-bar">
            <span className="tr-meta-pill"><i aria-hidden="true" />{room.schedule}</span>
            <span className="tr-meta-pill">{room.capacity}</span>
            <span className="tr-meta-pill">{room.format}</span>
          </div>
        </div>
      </section>

      {/* Main Custom Room Console */}
      <div className="tr-layout">
        {/* Left: Live Themed Chat Stage */}
        <section className="tr-chat panel" aria-label={`${room.name} conversation`}>
          <div className="tr-chat-head">
            <div className="tr-host-row">
              <span className="tr-host-dot" aria-hidden="true" />
              <strong>{room.hostAlias}</strong>
              <span className="meta">Anonymous host</span>
            </div>
            <Link className="btn-ghost tr-live-link" href="/instant">
              Match with a stranger &rarr;
            </Link>
          </div>

          <div ref={transcriptRef} className="tr-transcript" aria-live="polite">
            <AnimatePresence initial={false}>
              {messages.map((msg) => (
                <motion.div
                  key={msg.id}
                  className={`tr-bubble ${msg.from === "you" ? "is-mine" : "is-host"}`}
                  initial={{ opacity: 0, y: 10, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                >
                  <span className="tr-bubble-sender">{msg.from === "you" ? "YOU" : room.hostAlias.toUpperCase()}</span>
                  <p>{msg.text}</p>
                </motion.div>
              ))}
            </AnimatePresence>
            {typing ? (
              <div className="tr-bubble is-host tr-typing">
                <span className="typing-dots" aria-hidden="true"><span /><span /><span /></span>
              </div>
            ) : null}
          </div>

          <form className="tr-composer" onSubmit={handleSubmit}>
            <input
              type="text"
              value={draft}
              onChange={(e) => {
                setDraft(e.target.value);
                if (error) setError(null);
              }}
              placeholder={`Say something inside ${room.name}…`}
              maxLength={260}
              aria-label={`Message ${room.name}`}
            />
            <button type="submit" className="btn tr-send-btn" disabled={!draft.trim() || typing}>
              Send
            </button>
          </form>
          {error ? <p className="field-error" role="alert">{error}</p> : null}
        </section>

        {/* Right: Room Vibe & Starter Prompts */}
        <aside className="tr-sidebar">
          <div className="tr-side-card panel">
            <span className="meta">ROOM STARTERS</span>
            <h2>Jump in with a prompt</h2>
            <div className="tr-prompt-list">
              {room.prompts.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  className="tr-prompt-btn"
                  disabled={typing}
                  onClick={() => sendMessage(prompt)}
                >
                  <span>{prompt}</span>
                  <i aria-hidden="true">&rarr;</i>
                </button>
              ))}
            </div>
          </div>

          <div className="tr-side-card panel">
            <span className="meta">ROOM ATMOSPHERE</span>
            <ul className="tr-vibe-list">
              {room.vibeTags.map((tag) => (
                <li key={tag}>{tag}</li>
              ))}
            </ul>
            <p className="quiet tr-privacy-note">
              Blurred by default · Zero contact leaks · Leave anytime with one tap.
            </p>
            <Link className="btn tr-join-real" href="/onboarding?next=waiting">
              Join tonight&rsquo;s 9 PM room &rarr;
            </Link>
          </div>
        </aside>
      </div>

      {/* Quick Room Switcher */}
      <section className="tr-switcher" aria-label="Switch to another room">
        <span className="meta">EXPLORE OTHER ROOMS</span>
        <div className="tr-switcher-grid">
          {CURATED_ROOMS.filter((r) => r.slug !== room.slug).map((other) => (
            <Link
              key={other.slug}
              href={`/rooms/${other.slug}`}
              className="tr-switch-card panel"
              style={
                {
                  "--sw-accent": other.accent,
                } as React.CSSProperties
              }
            >
              <RoomIcon slug={other.slug} size={40} />
              <div>
                <strong>{other.name}</strong>
                <span>{other.schedule}</span>
              </div>
              <i aria-hidden="true">&rarr;</i>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
