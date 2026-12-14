"use client";

export type OrbMode = "drift" | "orbit" | "pair" | "room" | "reveal";

export function OrbField({ mode = "drift" }: { mode?: OrbMode }) {
  return (
    <div className="orb-field" data-mode={mode} aria-hidden="true">
      <div className="orb orb-a" />
      <div className="orb orb-b" />
      <div className="orb orb-c" />
      <div className="orb-ring" />
    </div>
  );
}
