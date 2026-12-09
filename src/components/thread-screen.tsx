"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Composer, Transcript } from "@/components/transcript";
import { useDialogOpen } from "@/components/use-dialog";
import { getPartnerById } from "@/lib/sample";
import { useStore } from "@/lib/store";

export function ThreadScreen({ id }: { id: string }) {
  const router = useRouter();
  const { state, partnerTyping, sendThreadMessage, blockPartner } = useStore();
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const [confirming, setConfirming] = useState(false);
  const dialogRef = useDialogOpen(confirming);
  const hasProfile = state.profile !== null;
  const thread = state.matches.find((m) => m.partnerId === id) ?? null;
  const person = getPartnerById(id);

  useEffect(() => {
    if (!hasProfile) {
      router.replace("/onboarding");
      return;
    }
    if (!thread) router.replace("/matches");
  }, [hasProfile, thread, router]);

  if (!thread) return null;

  const carried = thread.messages.filter((message) => !message.id.startsWith("thread-"));
  const later = thread.messages.filter((message) => message.id.startsWith("thread-"));

  function send() {
    const text = draft.trim();
    if (!text) {
      setError("Write a message.");
      return;
    }
    sendThreadMessage(id, text);
    setDraft("");
    setError("");
  }

  return (
    <>
      <div className="thread-breadcrumb">
        <Link className="btn-ghost" href="/matches">
          &larr; All matches
        </Link>
      </div>
      <h1>Your match</h1>
      <section className="matched-profile" aria-label="Match profile">
        <div className="matched-profile-art" aria-hidden="true"><span>{person.initials}</span></div>
        <div className="matched-profile-copy">
          <p className="match-state">MUTUAL YES · {thread.themeTitle.toUpperCase()}</p>
          <h2>{person.name}</h2>
          <p className="meta">{person.age} · {person.city} · {person.intention}</p>
          <p className="matched-bio">{person.bio}</p>
          {thread.sharedSignals.length > 0 ? (
            <ul className="chips">
              {thread.sharedSignals.map((signal) => (
                <li key={signal} className="chip" data-shared="true">{signal}</li>
              ))}
            </ul>
          ) : null}
          <ul className="chips">
            {person.interests.map((interest) => <li key={interest} className="chip">{interest}</li>)}
          </ul>
          {person.photos && person.photos.length > 0 ? (
            <div className="matched-photos-strip" aria-label={`${person.name}'s unlocked photos`}>
              {person.photos.slice(0, 4).map((src, idx) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={`${src}-${idx}`} src={src} alt={`${person.name} photo ${idx + 1}`} />
              ))}
            </div>
          ) : null}
        </div>
      </section>
      <section className="conversation-history">
        <h2>From the Mystery Room</h2>
        <Transcript messages={carried} />
      </section>
      <section className="conversation-history">
        <h2>Your ongoing conversation</h2>
        {later.length > 0 || partnerTyping ? (
          <Transcript messages={later} typing={partnerTyping} />
        ) : (
          <p className="quiet">No follow-up messages yet. Pick up where the seven minutes left off.</p>
        )}
      </section>
      {thread.blocked ? (
        <p className="quiet">Blocked. This conversation is closed.</p>
      ) : (
        <>
          <Composer id="thread-message" label="Message" value={draft} onChange={setDraft} onSubmit={send} error={error} />
          <div className="actions">
            <button className="btn-danger" type="button" onClick={() => setConfirming(true)}>
              Block
            </button>
          </div>
        </>
      )}
      <dialog ref={dialogRef} className="dialog" aria-labelledby="block-title" onClose={() => setConfirming(false)}>
        <div className="stack">
          <h2 id="block-title">Block this match</h2>
          <p>Blocking stops this conversation permanently. You will not be able to send or receive messages here.</p>
          <div className="actions">
            <button className="btn" type="button" onClick={() => dialogRef.current?.close()}>
              Keep the match
            </button>
            <button
              className="btn-danger"
              type="button"
              onClick={() => {
                dialogRef.current?.close();
                blockPartner(id);
              }}
            >
              Block
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}
