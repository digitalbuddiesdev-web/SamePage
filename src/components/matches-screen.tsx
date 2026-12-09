"use client";

import Link from "next/link";
import { getPartnerById } from "@/lib/sample";
import { useStore } from "@/lib/store";

export function MatchesScreen() {
  const { state } = useStore();
  const activeMatches = state.matches.filter((m) => !m.blocked);
  const blockedMatches = state.matches.filter((m) => m.blocked);

  return (
    <>
      <h1>Matches</h1>
      <p className="lede">Your conversations, opened by a mutual yes.</p>

      {state.matches.length === 0 ? (
        <section className="matches-empty" aria-labelledby="empty-matches-title">
          <div className="matches-art" aria-hidden="true">
            <svg viewBox="0 0 280 230">
              <path className="orbit-line" d="M31 149c30-96 188-99 218-5" />
              <path className="chat-shape chat-shape-left" d="M42 58h77a15 15 0 0 1 15 15v38a15 15 0 0 1-15 15H88l-20 15v-15h-26a15 15 0 0 1-15-15V73a15 15 0 0 1 15-15Z" />
              <path className="chat-shape chat-shape-right" d="M159 91h76a15 15 0 0 1 15 15v38a15 15 0 0 1-15 15h-10v15l-20-15h-46a15 15 0 0 1-15-15v-38a15 15 0 0 1 15-15Z" />
              <circle className="chat-dot" cx="68" cy="92" r="4" />
              <circle className="chat-dot" cx="89" cy="92" r="4" />
              <circle className="chat-dot" cx="110" cy="92" r="4" />
              <path className="chat-heart" d="M218 48c0-9-12-13-17-3-5-10-17-6-17 3 0 11 17 20 17 20s17-9 17-20Z" />
              <path className="connection-line" d="M119 126h40" />
              <circle className="connection-node" cx="140" cy="126" r="3.5" />
            </svg>
          </div>
          <h2 id="empty-matches-title">Your next conversation starts at 9:00 PM</h2>
          <p className="lede">Say yes after the room, and if the other person does too, the conversation opens here.</p>
          <div className="actions">
            <Link className="btn" href="/">See tonight&apos;s room</Link>
          </div>
          <div className="after-room" aria-label="What happens after a room">
            <p className="after-room-title">WHAT HAPPENS AFTER A ROOM</p>
            <ul className="after-room-list">
              <li className="after-room-item">
                <span className="after-room-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="7" /><path d="M12 9v3l2 2" /></svg>
                </span>
                <span className="after-room-copy">
                  <strong>7 anonymous minutes</strong>
                  <span>Talk first, without names or photos.</span>
                </span>
              </li>
              <li className="after-room-item">
                <span className="after-room-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24"><path d="M8 8h8M8 12h5" /><path d="M6 4h9l3 3v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z" /></svg>
                </span>
                <span className="after-room-copy">
                  <strong>A private yes or no</strong>
                  <span>Your answer stays private unless both say yes.</span>
                </span>
              </li>
              <li className="after-room-item">
                <span className="after-room-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24"><path d="M12 5 13.8 9l4.2.4-3.2 2.8.9 4.3L12 14.2 8.3 16.5l.9-4.3L6 9.4 10.2 9 12 5Z" /></svg>
                </span>
                <span className="after-room-copy">
                  <strong>Mutual reveal</strong>
                  <span>Names and profiles open only after a mutual yes.</span>
                </span>
              </li>
            </ul>
          </div>
        </section>
      ) : null}

      {activeMatches.length > 0 ? (
        <section className="matches-list" aria-label="Your matches">
          {activeMatches.map((thread) => {
            const person = getPartnerById(thread.partnerId);
            const lastMsg = thread.messages[thread.messages.length - 1];
            return (
              <Link key={thread.partnerId} className="match-row" href={`/matches/${person.id}`}>
                <div className="match-avatar" aria-hidden="true">
                  <span>{person.initials}</span>
                </div>
                <div className="match-row-copy">
                  <div className="match-row-top">
                    <strong>{person.name}</strong>
                    <span className="meta">{person.age}, {person.city}</span>
                  </div>
                  <p className="match-preview">
                    {lastMsg ? lastMsg.text : thread.sharedSignals.length > 0 ? `Connected over ${thread.sharedSignals[0].toLowerCase()}` : person.bio}
                  </p>
                  {thread.sharedSignals.length > 0 ? (
                    <p className="match-signals">{thread.sharedSignals.slice(0, 2).join(" · ")}</p>
                  ) : null}
                </div>
                <span className="match-open" aria-hidden="true">
                  <svg viewBox="0 0 24 24"><path d="m9 6 6 6-6 6" /></svg>
                </span>
              </Link>
            );
          })}
        </section>
      ) : null}

      {blockedMatches.length > 0 ? (
        <section className="stack follow" aria-label="Blocked matches">
          <p className="section-label">BLOCKED</p>
          {blockedMatches.map((thread) => {
            const person = getPartnerById(thread.partnerId);
            return (
              <div key={thread.partnerId} className="match-row blocked-match">
                <div className="match-avatar" aria-hidden="true">
                  <span>{person.initials}</span>
                </div>
                <div className="match-row-copy">
                  <div className="match-row-top">
                    <strong>{person.name}</strong>
                    <span className="meta">Blocked</span>
                  </div>
                </div>
              </div>
            );
          })}
        </section>
      ) : null}

      {state.history.length > 0 ? (
        <section className="follow" aria-labelledby="history-heading">
          <div className="section-head">
            <p className="section-label" id="history-heading">RECENT NIGHTS</p>
            <p className="meta">{state.history.length} recorded</p>
          </div>
          <div className="stack">
            {state.history.map((item) => (
              <article key={item.id} className="panel history-card">
                <p className="meta">
                  {item.dateLabel} · {item.themeTitle}
                </p>
                <p className="history-outcome">
                  {item.outcome === "matched" && item.partnerName
                    ? `Matched with ${item.partnerName}`
                    : item.outcome === "reported"
                      ? "Ended by report"
                      : "Closed without a reveal"}
                </p>
                <p className="meta">{item.messageCount} messages in the room</p>
              </article>
            ))}
          </div>
        </section>
      ) : null}
    </>
  );
}
