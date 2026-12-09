export function VeilIndicator() {
  return (
    <span className="veil-indicator" aria-label="Photos, name, and location are hidden">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M3 3l18 18" />
        <path d="M10.6 10.6a2 2 0 0 0 2.8 2.8" />
        <path d="M9.9 5.2A10.8 10.8 0 0 1 12 5c5 0 8.4 4.2 9.6 6.1a1.7 1.7 0 0 1 0 .8c-.6 1-1.7 2.5-3.2 3.7" />
        <path d="M6.1 6.1C4.7 7.1 3.6 8.6 2.4 11a1.7 1.7 0 0 0 0 .8C3.6 13.8 7 18 12 18c1 0 1.9-.2 2.7-.5" />
      </svg>
      <span>Veiled: photos, name, location</span>
    </span>
  );
}
