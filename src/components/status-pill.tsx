export type StatusTone = "neutral" | "primary" | "live" | "rose";

export function StatusPill({
  label,
  tone = "neutral",
}: {
  label: string;
  tone?: StatusTone;
}) {
  return (
    <span className="status-pill" data-tone={tone}>
      <span className="status-pill-dot" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}
