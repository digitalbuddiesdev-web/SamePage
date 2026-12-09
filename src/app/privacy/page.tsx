import Link from "next/link";

export default function PrivacyPage() {
  return (
    <section className="panel legal-page" aria-labelledby="privacy-title">
      <span className="meta">LEGAL &amp; PRIVACY</span>
      <h1 id="privacy-title">Privacy Policy</h1>
      <p className="lede">
        Same Page is built around anonymity first. Names, photos, and profile details stay hidden behind the veil until both participants independently choose Yes.
      </p>
      <div className="legal-sections">
        <div>
          <h2>What we collect</h2>
          <p className="quiet">
            Your email (for sign-in), date of birth (18+ verification), city-level location, matching preferences, Wavelength answers, and up to 6 optional photos. We never collect GPS coordinates.
          </p>
        </div>
        <div>
          <h2>How reveals &amp; votes work</h2>
          <p className="quiet">
            Votes are evaluated privately. Unreturned Yes votes are never disclosed to the other person. If you block or report someone, the session ends immediately and reveal is locked.
          </p>
        </div>
        <div>
          <h2>Deleting your data</h2>
          <p className="quiet">
            You can delete your account and clear local browser state at any time from your Profile page using the Hold-to-Clear control.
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
