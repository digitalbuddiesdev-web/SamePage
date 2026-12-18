"use client";

import Image from "next/image";
import Link from "next/link";
import { motion } from "framer-motion";
import { MotionArtCard } from "@/website/components/art-showcase";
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
          <p className="lede">Your conversations unlocked by a mutual yes.</p>
        </div>
        <div className="actions">
          <Link className="btn-ghost" href="/discover">Discover</Link>
          <Link className="btn-ghost" href="/instant">Instant Chat</Link>
        </div>
      </div>

      {state.matches.length === 0 ? (
        <section className="matches-empty-v2 panel" aria-labelledby="empty-matches-title">
          <div className="matches-empty-art">
            <MotionArtCard src="/art/human-room-duo.jpg" alt="Two strangers behind a frosted veil" badge="MUTUAL ONLY" caption="Two yesses lift the veil." aspect="square" floatMode="breathe" />
          </div>
          <div className="matches-empty-copy">
            <h2 id="empty-matches-title">No real matches yet</h2>
            <p className="lede">When you and another real person both say yes after a room, your match opens here.</p>
            <div className="actions">
              <Link className="btn" href="/waiting">Join tonight’s room</Link>
              <Link className="btn-ghost" href="/instant">Instant Chat (no login)</Link>
            </div>
          </div>
        </section>
      ) : null}

      {activeMatches.length > 0 ? (
        <section className="matches-list-v2" aria-label="Your matches">
          {activeMatches.map((thread, idx) => {
            const name = thread.partnerProfile?.name || "Match";
            const lastMsg = thread.messages[thread.messages.length - 1];
            const thumb = thread.partnerProfile?.photos?.[0];
            const id = thread.matchId || thread.partnerId;
            return (
              <motion.div key={id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: idx * 0.05, duration: 0.25 }}>
                <Link className="match-row match-row-v2 panel" href={`/matches/${id}`}>
                  <div className="match-avatar match-avatar-photo" aria-hidden="true">
                    {thumb ? <Image src={thumb} alt="" width={48} height={48} unoptimized /> : <span>{name.slice(0,2).toUpperCase()}</span>}
                  </div>
                  <div className="match-row-copy">
                    <div className="match-row-top">
                      <strong>{name}</strong>
                      {thread.partnerProfile?.city ? <span className="meta">{thread.partnerProfile.city}</span> : null}
                      <span className="status-pill" data-tone="rose"><span className="status-pill-dot" aria-hidden="true" />{thread.themeTitle}</span>
                    </div>
                    <p className="match-preview">{lastMsg ? lastMsg.text : "You both said yes."}</p>
                  </div>
                  <span className="match-open" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="m9 6 6 6-6 6" /></svg></span>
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
            const name = thread.partnerProfile?.name || "Match";
            const id = thread.matchId || thread.partnerId;
            return (
              <div key={id} className="match-row blocked-match panel">
                <div className="match-avatar" aria-hidden="true"><span>{name.slice(0,2).toUpperCase()}</span></div>
                <div className="match-row-copy"><div className="match-row-top"><strong>{name}</strong><span className="meta">Blocked</span></div></div>
              </div>
            );
          })}
        </section>
      ) : null}
    </div>
  );
}
