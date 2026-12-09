export function Sigil({ tone = "lantern" }: { tone?: "lantern" | "rose" }) {
  return (
    <div className={`sigil sigil-${tone}`} aria-hidden="true">
      <svg viewBox="0 0 40 40">
        <circle cx="20" cy="20" r="12" />
        <path d="M20 8v24M8 20h24M11.5 11.5l17 17M28.5 11.5l-17 17" />
        <circle cx="20" cy="20" r="3" />
      </svg>
    </div>
  );
}
