"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Composer, Transcript } from "@/website/components/transcript";
import { HoldToConfirmButton } from "@/website/components/ui/hold-to-confirm";
import { useToast } from "@/website/components/toast";
import { playChime } from "@/lib/sound";
import { useStore } from "@/lib/store";

export function ThreadScreen({ id }: { id: string }) {
  const router = useRouter();
  const { toast } = useToast();
  const { state, partnerTyping, sendThreadMessage, blockPartner } = useStore();
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const [meetDay, setMeetDay] = useState("This Saturday");
  const [meetSpot, setMeetSpot] = useState("Filter coffee");
  const [meetSent, setMeetSent] = useState(false);
  const hasProfile = state.profile !== null;
  const thread = state.matches.find((m) => m.partnerId === id || m.matchId === id) ?? null;
  const person = thread?.partnerProfile ? { id: thread.partnerId, name: thread.partnerProfile.name || 'Match', initials: (thread.partnerProfile.name||'M').slice(0,2).toUpperCase(), age: 0, city: thread.partnerProfile.city || '', intention: thread.partnerProfile.intention || 'Open to either', bio: thread.partnerProfile.bio || '', interests: thread.partnerProfile.interests || [], photos: thread.partnerProfile.photos || [] } : null;

  useEffect(() => {
    if (!hasProfile) {
      router.replace("/onboarding");
      return;
    }
    if (!thread) router.replace("/matches");
  }, [hasProfile, thread, router]);

  if (!thread || !person) return null;

  const carried = thread.messages.filter((message) => !message.id.startsWith("thread-"));
  const later = thread.messages.filter((message) => message.id.startsWith("thread-"));

  function send() {
    const text = draft.trim();
    if (!text) {
      setError("Write a message.");
      return;
    }
    sendThreadMessage(id, text);
    playChime("message");
    setDraft("");
    setError("");
  }

  return (
    <section className="thread-studio-shell" aria-label={`Conversation with ${person.name}`}>
      <div className="thread-breadcrumb">
        <Link className="btn-ghost" href="/matches">
          &larr; All matches
        </Link>
        <span className="status-pill" data-tone="rose">
          <span className="status-pill-dot" aria-hidden="true" />
          MUTUAL YES · {thread.themeTitle.toUpperCase()}
        </span>
      </div>

      <div className="thread-studio-grid">
        {/* Left: Pinned Match Bento Mini-Card */}
        <aside className="thread-profile-rail panel">
          <div className="thread-profile-head">
            <div className="match-avatar match-avatar-photo" aria-hidden="true">
              {person.photos?.[0] ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={person.photos[0]} alt="" />
              ) : (
                <span>{person.initials}</span>
              )}
            </div>
            <div>
              <h1>{person.name}</h1>
              <p className="meta">
                {person.age > 0
                  ? `${person.age} · ${[person.city, person.intention].filter(Boolean).join(" · ")}`
                  : [person.city, person.intention].filter(Boolean).join(" · ")}
              </p>
            </div>
          </div>

          <p className="matched-bio">{person.bio}</p>

          {thread.sharedSignals.length > 0 ? (
            <div className="stack">
              <span className="meta">SHARED WAVELENGTH</span>
              <ul className="chips">
                {thread.sharedSignals.map((signal) => (
                  <li key={signal} className="chip" data-shared="true">
                    ✦ {signal}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="stack">
            <span className="meta">INTERESTS</span>
            <ul className="chips">
              {person.interests.map((interest) => (
                <li key={interest} className="chip">
                  {interest}
                </li>
              ))}
            </ul>
          </div>

          {person.photos && person.photos.length > 0 ? (
            <div className="matched-photos-strip" aria-label={`${person.name}'s unlocked photos`}>
              {person.photos.slice(0, 4).map((src, idx) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={`${src}-${idx}`} src={src} alt={`${person.name} photo ${idx + 1}`} />
              ))}
            </div>
          ) : null}

          {!thread.blocked ? (
            <div className="thread-block-box">
              <span className="meta">SAFETY</span>
              <HoldToConfirmButton
                size="sm"
                variant="danger"
                label="Hold to block match"
                holdingLabel="Keep holding…"
                confirmedLabel="Blocked"
                onConfirm={() => {
                  void blockPartner(id).then(() => {
                    toast({ title: "Connection blocked", description: "They can no longer message you.", tone: "info" });
                  });
                }}
              />
            </div>
          ) : null}
        </aside>

        {/* Right: Live Conversation Console */}
        <div className="thread-chat-rail">
          {carried.length > 0 ? (
            <section className="panel conversation-history">
              <span className="meta">FROM THE 7-MINUTE ROOM</span>
              <Transcript messages={carried} />
            </section>
          ) : null}

          <section className="panel conversation-history">
            <span className="meta">ONGOING CONVERSATION</span>
            {later.length > 0 || partnerTyping ? (
              <Transcript messages={later} typing={partnerTyping} />
            ) : (
              <p className="quiet">
                No follow-up messages yet. Pick up where the seven minutes left off.
              </p>
            )}
            {thread.blocked ? (
              <p className="quiet">Blocked. This conversation is closed.</p>
            ) : (
              <>
                <div className="propose-meet-card">
                  <div className="propose-meet-head">
                    <span className="meta">PROPOSE A QUIET MEET</span>
                    {meetSent ? <span className="meta">Invite sent ✓</span> : null}
                  </div>
                  <div className="propose-meet-controls">
                    <select value={meetDay} onChange={(e) => { setMeetDay(e.target.value); setMeetSent(false); }} aria-label="Meet day">
                      <option value="This Friday">This Friday</option>
                      <option value="This Saturday">This Saturday</option>
                      <option value="This Sunday">This Sunday</option>
                    </select>
                    <select value={meetSpot} onChange={(e) => { setMeetSpot(e.target.value); setMeetSent(false); }} aria-label="Meet vibe">
                      <option value="Filter coffee">Filter coffee</option>
                      <option value="Evening walk">Evening walk</option>
                      <option value="Quiet bookshop">Quiet bookshop</option>
                    </select>
                    <button
                      type="button"
                      className="btn-ghost"
                      onClick={() => {
                        sendThreadMessage(
                          id,
                          `☕ Meet proposal: ${meetDay} for ${meetSpot.toLowerCase()}${person.city ? ` in ${person.city}` : ""}?`
                        );
                        playChime("spark");
                        setMeetSent(true);
                      }}
                    >
                      Send invite &rarr;
                    </button>
                  </div>
                </div>
                <Composer
                  id="thread-message"
                  label="Message"
                  value={draft}
                  onChange={setDraft}
                  onSubmit={send}
                  error={error}
                />
              </>
            )}
          </section>
        </div>
      </div>
    </section>
  );
}

