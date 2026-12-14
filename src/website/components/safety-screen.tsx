"use client";

import { useState } from "react";
import Link from "next/link";
import { SafetyPrismGraphic } from "@/website/components/art-showcase";
import { detectContactDetail } from "@/lib/safety";
import { useStore } from "@/lib/store";

const COMMITMENTS = [
  {
    num: "01",
    title: "Private vote, zero exposure",
    body: "A single no, or silence when the timer ends, closes the room quietly. Neither person ever sees an unreturned Yes.",
  },
  {
    num: "02",
    title: "City-level location only",
    body: "Profiles store your city or region — never GPS pins or home neighborhoods. Names stay locked until mutual reveal.",
  },
  {
    num: "03",
    title: "One-tap report & instant exit",
    body: "Reporting inside any room ends the conversation immediately, locks reveal, and logs the reason for moderation review.",
  },
  {
    num: "04",
    title: "18+ verified age gate",
    body: "Date of birth is validated during onboarding on both client and server. Under-18 accounts cannot join any queue.",
  },
] as const;

export function SafetyScreen() {
  const { state } = useStore();
  const [probe, setProbe] = useState("");
  const guardrailWarning = probe.trim() ? detectContactDetail(probe) : null;

  return (
    <div className="sf-page">
      {/* Hero Banner */}
      <section className="sf-hero panel">
        <div className="sf-hero-main">
          <div className="sf-prism-wrap">
            <SafetyPrismGraphic size={58} />
          </div>
          <div className="sf-hero-copy">
            <span className="meta">SAFETY &amp; TRUST</span>
            <h1>Built to stay private until you both say yes.</h1>
            <p className="lede">
              Protection isn’t buried in a settings menu — it runs inside every room, every vote, and every video veil.
            </p>
          </div>
        </div>
        <div className="sf-hero-links">
          <Link className="btn-ghost" href="/privacy">Privacy policy</Link>
          <Link className="btn-ghost" href="/terms">Terms of service</Link>
        </div>
      </section>

      {/* 2x2 Safeguards Grid */}
      <section className="sf-section" aria-label="Core safety commitments">
        <div className="sf-grid">
          {COMMITMENTS.map((item) => (
            <article key={item.num} className="sf-card panel">
              <span className="sf-num">{item.num}</span>
              <h2>{item.title}</h2>
              <p className="quiet">{item.body}</p>
            </article>
          ))}
        </div>
      </section>

      {/* Interactive Guardrail Tester + Moderation Log Split */}
      <div className="sf-split">
        <section className="sf-tool panel" aria-labelledby="guardrail-heading">
          <span className="meta">LIVE TEST</span>
          <h2 id="guardrail-heading">Room contact guardrail</h2>
          <p className="quiet">
            Try typing a phone number, email, social handle, or link to see how rooms block contact leaks before they send.
          </p>

          <div className="sf-probe-box">
            <label htmlFor="guardrail-probe" className="sr-only">Sample message</label>
            <input
              id="guardrail-probe"
              value={probe}
              onChange={(event) => setProbe(event.target.value)}
              placeholder="e.g. Text me at 9876543210 or @handle"
            />
            <div className="sf-quick-samples">
              <button type="button" className="sf-sample-btn" onClick={() => setProbe("Text me at 9876543210")}>
                Try phone #
              </button>
              <button type="button" className="sf-sample-btn" onClick={() => setProbe("email me at hi@example.com")}>
                Try email
              </button>
              <button type="button" className="sf-sample-btn" onClick={() => setProbe("Favorite rainy day song?")}>
                Try safe line
              </button>
            </div>
          </div>

          <div
            className={`sf-result ${guardrailWarning ? "is-blocked" : probe.trim() ? "is-safe" : ""}`}
            role="status"
            aria-live="polite"
          >
            {guardrailWarning ? (
              <>
                <strong>Blocked by privacy veil</strong>
                <span>{guardrailWarning}</span>
              </>
            ) : probe.trim() ? (
              <>
                <strong>Clear to send</strong>
                <span>No personal contact info detected in this message.</span>
              </>
            ) : (
              <span>Checks run locally before sending and again on the server.</span>
            )}
          </div>
        </section>

        <section className="sf-log panel" aria-labelledby="reports-heading">
          <div className="sf-log-head">
            <div>
              <span className="meta">TRANSPARENCY</span>
              <h2 id="reports-heading">Your moderation log</h2>
            </div>
            <span className="sf-count-pill">{state.reports.length}</span>
          </div>

          {state.reports.length === 0 ? (
            <div className="sf-empty">
              <p className="quiet">No reports submitted from your browser. If you report someone mid-room, it appears here immediately.</p>
            </div>
          ) : (
            <div className="sf-report-list">
              {state.reports.map((report) => (
                <article key={report.id} className="sf-report-item">
                  <div className="sf-report-top">
                    <strong>{report.reason}</strong>
                    <span className="meta">
                      {new Date(report.at).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })} · {report.phase}
                    </span>
                  </div>
                  <p className="quiet">{report.note || "No additional note provided."}</p>
                </article>
              ))}
            </div>
          )}

          <div className="sf-log-foot">
            <Link className="btn" href="/instant">Open Instant chat &rarr;</Link>
            <Link className="btn-ghost" href="/">Back home</Link>
          </div>
        </section>
      </div>
    </div>
  );
}
