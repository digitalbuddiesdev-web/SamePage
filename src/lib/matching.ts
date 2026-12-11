import { personalityDeck, scenarioPrompts } from "./sample";
import type { PartnerPersona, Profile, WavelengthAnswers } from "./types";

export type CompatibilityBreakdown = {
  score: number; // 0..100
  cityPoints: number;
  intentionPoints: number;
  interestPoints: number;
  wavelengthPoints: number;
  sharedSignals: string[];
};

function intentionScore(a: string, b: string): number {
  if (!a || !b) return 0;
  if (a === b) return 25;
  if (a === "Open to either" || b === "Open to either") return 16;
  return 0;
}

export function scoreCompatibility(
  profile: Profile | null,
  wavelength: WavelengthAnswers,
  candidate: PartnerPersona
): CompatibilityBreakdown {
  const sharedSignals: string[] = [];
  let cityPoints = 0;
  let intentionPoints = 0;
  let interestPoints = 0;
  let wavelengthPoints = 0;

  if (profile) {
    if (profile.city && profile.city === candidate.city) {
      cityPoints = 15;
      sharedSignals.push(`Both in ${candidate.city}`);
    }

    intentionPoints = intentionScore(profile.intention, candidate.intention);
    if (profile.intention === candidate.intention) {
      sharedSignals.push(candidate.intention);
    }

    const myInterests = new Set(profile.interests);
    const sharedInterests = candidate.interests.filter((item) => myInterests.has(item));
    for (const item of sharedInterests) sharedSignals.push(item);

    const unionSize = new Set([...profile.interests, ...candidate.interests]).size || 1;
    const jaccard = sharedInterests.length / unionSize;
    interestPoints = Math.min(25, Math.round(sharedInterests.length * 6 + jaccard * 14));
  }

  let waveMatches = 0;
  for (const card of personalityDeck) {
    const mine = wavelength.deck[card.id];
    const theirs = candidate.deckAnswers[card.id];
    if (mine && theirs && mine === theirs) {
      waveMatches += 1;
      sharedSignals.push(mine);
    }
  }
  for (const card of scenarioPrompts) {
    const mine = wavelength.scenarios[card.id];
    const theirs = candidate.scenarioAnswers[card.id];
    if (mine && theirs && mine === theirs) {
      waveMatches += 1;
      sharedSignals.push(mine);
    }
  }

  // Daily question keyword overlap bonus (up to 6 pts)
  let dailyBonus = 0;
  if (wavelength.dailyQuestion.trim() && candidate.dailyAnswer.trim()) {
    const myWords = new Set(
      wavelength.dailyQuestion
        .toLowerCase()
        .split(/[^a-z0-9]+/)
        .filter((w) => w.length >= 4)
    );
    const theirWords = candidate.dailyAnswer
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length >= 4);
    const overlap = theirWords.filter((w) => myWords.has(w)).length;
    dailyBonus = Math.min(6, overlap * 3);
  }

  wavelengthPoints = Math.min(35, waveMatches * 6 + dailyBonus);

  // Base baseline of 25 when eligible + weighted score capped at 99
  const raw = 25 + cityPoints + intentionPoints + interestPoints + wavelengthPoints;
  const score = Math.min(99, Math.max(42, raw));

  return {
    score,
    cityPoints,
    intentionPoints,
    interestPoints,
    wavelengthPoints,
    sharedSignals: Array.from(new Set(sharedSignals)).slice(0, 5),
  };
}
