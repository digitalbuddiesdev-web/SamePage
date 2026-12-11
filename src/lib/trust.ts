const TRUST_KEY = "same_page_trust_score";

export function getTrustScore(): number {
  if (typeof window === "undefined") return 100;
  try {
    const raw = localStorage.getItem(TRUST_KEY);
    if (!raw) return 100;
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? Math.max(50, Math.min(120, parsed)) : 100;
  } catch {
    return 100;
  }
}

export function adjustTrustScore(delta: number): number {
  const next = Math.max(50, Math.min(120, getTrustScore() + delta));
  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(TRUST_KEY, String(next));
      window.dispatchEvent(new Event("same-page-trust-change"));
    } catch {
      // Ignore storage errors
    }
  }
  return next;
}
