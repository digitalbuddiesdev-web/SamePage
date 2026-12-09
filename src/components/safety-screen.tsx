"use client";

import { useState } from "react";
import Link from "next/link";
import { SafetyPrismGraphic } from "@/components/art-showcase";
import { useStore } from "@/lib/store";

function detectContactDetail(text: string): string | null {
  if (/[^\s@]+@[^\s@]+\.[^\s@]+/.test(text)) return "Email addresses are held back inside the anonymous room.";
  if (/(?:\+?\d[\s-]?){10,}/.test(text)) return "Phone numbers stay private until both people say yes.";
  if (/https?:\/\/|instagram\.com|t\.me|wa\.me/i.test(text)) return "External links and social handles are blocked during the seven-minute chat.";
  return null;
}

export function SafetyScreen() {
  const { state } = useStore();
  const [probe, setProbe] = useState("");
  const guardrailWarning = probe.trim() ? detectContactDetail(probe) : null;

  return (
    <>
      <div className="safety-head-banner">
        <SafetyPrismGraphic size={54} />
        <div>
          <h1>Safety &amp; Trust</h1>
          <p className="lede">
            Safety controls live inside the room and reveal flow-not buried in settings. Here is how privacy and moderation work on Same Page.
          </p>
        </div>
      </div>

      <section className="safety-grid" aria-label="Core safety commitments">
        <article className="panel">
          <h2>Private vote, zero exposure</h2>
          <p>
            A single no, or silence when the timer ends, closes the room immediately. Neither person ever learns how the other voted unless both say yes.
          </p>
        </article>
        <article className="panel">
          <h2>City-level location only</h2>
          <p>
            Profiles store your city or region, never GPS coordinates or neighbourhood pins. Real names stay hidden until a mutual reveal.
          </p>
        </article>
        <article className="panel">
          <h2>One-tap report &amp; exit</h2>
          <p>
            Reporting inside the room ends the conversation on the spot, prevents any reveal, and logs the reason for moderation review.
          </p>
        </article>
        <article className="panel">
          <h2>18+ age gate</h2>
          <p>
            Every profile validates date of birth during onboarding. Accounts under 18 are rejected before entering any queue.
          </p>
        </article>
      </section>

      <section className="wavelength-section" aria-labelledby="guardrail-heading">
        <h2 id="guardrail-heading">Anonymous room guardrail check</h2>
        <p className="quiet">
          Test how the seven-minute room prevents accidental or pressured sharing of phone numbers, emails, or external links.
        </p>
        <div className="panel form-wrap">
          <div className="field">
            <label htmlFor="guardrail-probe">Try typing a sample message</label>
            <input
              id="guardrail-probe"
              value={probe}
              onChange={(event) => setProbe(event.target.value)}
              placeholder="e.g. Text me at 9876543210 or name@example.com"
            />
            {guardrailWarning ? (
              <p className="error" role="status">{guardrailWarning}</p>
            ) : probe.trim() ? (
              <p className="quiet" role="status">Clear to send in the anonymous room.</p>
            ) : (
              <p className="hint">Checks happen before a message leaves your device and on the server.</p>
            )}
          </div>
        </div>
      </section>

      <section className="wavelength-section" aria-labelledby="reports-heading">
        <div className="section-head">
          <h2 id="reports-heading">Your moderation log</h2>
          <p className="meta">{state.reports.length} recorded</p>
        </div>
        {state.reports.length === 0 ? (
          <div className="panel form-wrap">
            <p>No reports have been submitted.</p>
            <div className="actions">
              <Link className="btn-ghost" href="/">Return to Tonight</Link>
            </div>
          </div>
        ) : (
          <div className="stack form-wrap">
            {state.reports.map((report) => (
              <article key={report.id} className="panel">
                <p className="meta">
                  {new Date(report.at).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })} � Phase: {report.phase}
                </p>
                <h3>{report.reason}</h3>
                {report.note ? <p>{report.note}</p> : <p className="quiet">No additional note provided.</p>}
              </article>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
