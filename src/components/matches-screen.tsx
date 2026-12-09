"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { MotionArtCard } from "@/components/art-showcase";
import { getPartnerById } from "@/lib/sample";
import { useStore } from "@/lib/store";

export function MatchesScreen() {
  const { state } = useStore();
  const activeMatches = state.matches.filter((m) => !m.blocked);
  const blockedMatches = state.matches.filter((m) => m.blocked);

  return (
    <div className="matches-page-v2">
      <div className="matches-head-v2">
        <div>
          <span className="meta">UNLOCKED CONNECTIONS · {activeMatches.length} ACTIVE</span>
          <h1>Matches</h1>
          <p className="lede">
            Your conversations unlocked by a mutual Yes—from tonight&apos;s 9:00 PM room or the veiled Discover deck.
          </p>
        </div>
        <div className="actions">
          <Link className="btn-ghost" href="/discover">
            Discover Swipe &rarr;
          </Link>
          <Link className="btn-ghost" href="/instant">
            Instant Chat
          </Link>
        </div>
      </div>

      {state.matches.length === 0 ? (
        <section className="matches-empty-v2 panel" aria-labelledby="empty-matches-title">
          <div className="matches-empty-art">
            <MotionArtCard
              src="/art/human-room-duo.jpg"
              alt="Two 3D stylized strangers behind a frosted glass veil"
              badge="MUTUAL ONLY"
              caption="Two yesses lift the veil."
              aspect="square"
              floatMode="breathe"
            />
          </div>

          <div className="matches-empty-copy">
            <h2 id="empty-matches-title">Your next conversation starts at 9:00 PM—or on Discover</h2>
            <p className="lede">
              Say yes after a seven-minute room, or match on the veiled Discover deck. Once both people say yes, photos and your unlimited thread open here.
            </p>
            <div className="actions">
              <Link className="btn" href="/discover">
                Open Discover Swipe &rarr;
              </Link>
              <Link className="btn-ghost" href="/instant">
                Instant Chat (no login)
              </Link>
              <Link className="btn-ghost" href="/">
                See tonight&apos;s room
              </Link>
            </div>

            <div className="after-room" aria-label="What happens after a room">
              <p className="after-room-title">HOW CONNECTIONS UNLOCK</p>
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
                    <span>4+ photos and unlimited chat open immediately.</span>
                  </span>
                </li>
              </ul>
            </div>
          </div>
        </section>
      ) : null}

      {activeMatches.length > 0 ? (
        <section className="matches-list-v2" aria-label="Your matches">
          {activeMatches.map((thread, idx) => {
            const person = getPartnerById(thread.partnerId);
            const lastMsg = thread.messages[thread.messages.length - 1];
            const thumb = person.photos?.[0];
            return (
              <motion.div
                key={thread.partnerId}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.05, duration: 0.25 }}
              >
                <Link className="match-row match-row-v2 panel" href={`/matches/${person.id}`}>
                  <div className="match-avatar match-avatar-photo" aria-hidden="true">
                    {thumb ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={thumb} alt="" />
                    ) : (
                      <span>{person.initials}</span>
                    )}
                  </div>
                  <div className="match-row-copy">
                    <div className="match-row-top">
                      <strong>{person.name}</strong>
                      <span className="meta">{person.age} · {person.city}</span>
                      <span className="status-pill" data-tone="rose">
                        <span className="status-pill-dot" aria-hidden="true" />
                        {thread.themeTitle}
                      </span>
                    </div>
                    <p className="match-preview">
                      {lastMsg
                        ? lastMsg.text
                        : thread.sharedSignals.length > 0
                          ? `Connected over ${thread.sharedSignals[0].toLowerCase()}`
                          : person.bio}
                    </p>
                    {thread.sharedSignals.length > 0 ? (
                      <div className="chips">
                        {thread.sharedSignals.slice(0, 3).map((sig) => (
                          <span key={sig} className="chip" data-shared="true">
                            ✦ {sig}
                          </span>
                        ))}
                      </div>
                    ) : null}
                  </div>
                  <span className="match-open" aria-hidden="true">
                    <svg viewBox="0 0 24 24"><path d="m9 6 6 6-6 6" /></svg>
                  </span>
                </Link>
              </motion.div>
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
              <div key={thread.partnerId} className="match-row blocked-match panel">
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
          <div className="nights-grid">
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
    </div>
  );
}
