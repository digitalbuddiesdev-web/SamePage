import { doorAt, type Door } from "./time";

export type ClockSource = "preview" | "server";

export type ClockReading = Door & {
  source: ClockSource;
  serverNow?: string;
};

/**
 * Browser fallback for the IST clock.
 * Prefer `fetchServerDoor()` which reads from `/api/clock`.
 */
export function readPreviewDoor(now = new Date()): ClockReading {
  return { source: "preview", ...doorAt(now) };
}

export async function fetchServerDoor(): Promise<ClockReading> {
  try {
    const res = await fetch("/api/clock", { cache: "no-store" });
    if (!res.ok) return readPreviewDoor();
    const data = (await res.json()) as ClockReading;
    if (typeof data.open === "boolean" && typeof data.untilNine === "number") {
      return data;
    }
    return readPreviewDoor();
  } catch {
    return readPreviewDoor();
  }
}
