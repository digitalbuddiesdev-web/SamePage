export function MinuteMarks({ elapsedMs, running }: { elapsedMs: number; running: boolean }) {
  const minute = Math.min(6, Math.floor(elapsedMs / 60000));
  return (
    <div className="marks" role="img" aria-label={running ? `Minute ${minute + 1} of 7` : "Seven minutes, not started"}>
      {Array.from({ length: 7 }, (_, index) => {
        const state = !running ? "ahead" : index < minute ? "done" : index === minute ? "now" : "ahead";
        return <span key={index} className="mark" data-state={state} />;
      })}
    </div>
  );
}

export function PairingMarks() {
  return (
    <div className="pairing" aria-hidden="true">
      <span className="mark you-mark" />
      <span className="mark them-mark" />
    </div>
  );
}
