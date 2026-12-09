import Link from "next/link";

export default function NotFound() {
  return (
    <section className="not-found" aria-labelledby="not-found-title">
      <p className="figure">404</p>
      <h1 id="not-found-title">This room isn&apos;t on tonight&apos;s schedule.</h1>
      <p className="lede">
        The page you followed doesn&apos;t exist, or the link is from an earlier night. Head back to tonight&apos;s room.
      </p>
      <div className="actions">
        <Link className="btn" href="/">
          Return to Tonight
        </Link>
        <Link className="btn-ghost" href="/matches">
          Open Matches
        </Link>
      </div>
    </section>
  );
}
