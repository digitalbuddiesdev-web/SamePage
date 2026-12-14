import Link from "next/link";

export default function TermsPage() {
  return (
    <section className="panel legal-page" aria-labelledby="terms-title">
      <span className="meta">TERMS OF SERVICE</span>
      <h1 id="terms-title">Community Guidelines &amp; Terms</h1>
      <p className="lede">
        Same Page is an 18+ space designed for calm, respectful conversations at 9:00 PM IST and through our veiled Wavelength deck.
      </p>
      <div className="legal-sections">
        <div>
          <h2>Eligibility &amp; authenticity</h2>
          <p className="quiet">
            You must be at least 18 years old and use your own photos and truthful details. Impersonation, harassment, or automated scraping is strictly prohibited.
          </p>
        </div>
        <div>
          <h2>Room &amp; swipe conduct</h2>
          <p className="quiet">
            Sharing phone numbers, social handles, or external links inside anonymous seven-minute rooms is blocked by default to protect both participants before mutual consent.
          </p>
        </div>
        <div>
          <h2>Moderation</h2>
          <p className="quiet">
            Reports submitted inside any room or match thread are reviewed by our moderation team and may result in immediate account restriction.
          </p>
        </div>
      </div>
      <div className="actions">
        <Link className="btn-ghost" href="/safety">Safety &amp; Trust</Link>
        <Link className="btn-ghost" href="/">Back to Same Page</Link>
      </div>
    </section>
  );
}
