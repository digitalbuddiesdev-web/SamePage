import type { PartnerPersona, Profile, WavelengthAnswers } from "./types";

export const cities = [
  "Bengaluru",
  "Mumbai",
  "Delhi",
  "Pune",
  "Hyderabad",
  "Chennai",
  "Kolkata",
  "Jaipur",
  "Kochi",
  "Chandigarh",
] as const;

export const interestOptions = [
  "Night walks",
  "Old film songs",
  "Cooking",
  "Cricket",
  "Poetry",
  "Trekking",
  "Coffee",
  "Museums",
  "Live music",
  "Street food",
  "Books",
  "Photography",
] as const;

export const intentions = [
  "Something serious",
  "Open to either",
  "Friendship first",
] as const;

export const genders = ["Woman", "Man", "Nonbinary"] as const;

export const prompts = [
  "What do you look forward to after a long day?",
  "What would you never put on a profile?",
  "Where do you actually like to talk?",
] as const;

export const partnerReplies = [
  "What made you come in tonight, honestly?",
  "I like that this ends. It keeps me from performing.",
  "Tell me something you would never put on a profile.",
  "If we both say yes, what should we talk about next?",
] as const;

export const openingLine =
  "I'm here. We can talk without names until the end.";

export const roomMs = 7 * 60 * 1000;

export const reportReasons = [
  "Inappropriate messages",
  "Asked for contact details",
  "Spam",
  "They seemed under 18",
  "Something else",
] as const;

export type DeckCard = {
  id: string;
  prompt: string;
  options: string[];
};

export const personalityDeck: DeckCard[] = [
  {
    id: "sunday-morning",
    prompt: "My ideal Sunday starts with…",
    options: [
      "An early quiet walk",
      "A slow homemade breakfast",
      "Sleeping past ten with chai",
      "A bookstore & filter coffee run",
      "Old film songs while tidying up",
    ],
  },
  {
    id: "social-energy",
    prompt: "At a crowded dinner, I usually…",
    options: [
      "Find one person to talk deeply with",
      "Float between tables",
      "Leave a little early for air",
      "Play host so everyone feels included",
      "Quietly observe and crack dry jokes",
    ],
  },
  {
    id: "conflict-style",
    prompt: "When something feels off, I prefer to…",
    options: [
      "Name it gently right away",
      "Walk first, then talk",
      "Write it out so I'm clear",
      "Sit over tea and untangle it slowly",
      "Sleep on it so I don't react fast",
    ],
  },
  {
    id: "ritual",
    prompt: "A small non-negotiable in my week is…",
    options: [
      "Cooking without a recipe",
      "Calling family on Sunday",
      "An hour with a book or album",
      "A late-night walk with zero pings",
      "Trying one new food spot solo",
    ],
  },
];

export const scenarioPrompts: DeckCard[] = [
  {
    id: "last-minute",
    prompt: "Your plans cancel at 8:30 PM on a Friday. What sounds like you?",
    options: [
      "Turn it into a spontaneous solo dinner",
      "Text a friend to come over",
      "Stay in and enjoy the quiet",
      "Find a quiet café with a notebook",
      "Queue a comfort movie & order in",
    ],
  },
  {
    id: "monsoon-evening",
    prompt: "It starts pouring just as you step out. You…",
    options: [
      "Duck into the nearest chai stall",
      "Walk in it anyway",
      "Take the long cab ride home with music",
      "Wait under an awning & people-watch",
      "Head straight for hot street food",
    ],
  },
  {
    id: "first-meet",
    prompt: "For a first real-world meet after matching, you pick…",
    options: [
      "Filter coffee and a walk",
      "A quiet bookshop or gallery",
      "Street food somewhere lively",
      "Late-afternoon museum & chai",
      "A neighbourhood bakery with window seats",
    ],
  },
];

export const dailyQuestionPrompt = {
  id: "daily-2026-12",
  question: "What little thing can turn an ordinary Tuesday around?",
  placeholder: "e.g. A song I haven't heard in years, or someone remembering a detail I mentioned once.",
};

export type ThemedNight = {
  id: string;
  title: string;
  subtitle: string;
  cadence: string;
  promptHint: string;
};

export const themedNights: ThemedNight[] = [
  {
    id: "open-room",
    title: "The 9 PM Room",
    subtitle: "Seven unscripted minutes before names or photos.",
    cadence: "Tonight · 9:00 PM IST",
    promptHint: "What made you show up tonight instead of scrolling?",
  },
  {
    id: "soundtracks",
    title: "Late Night Soundtracks",
    subtitle: "Paired around the albums, film songs, and concerts you grew up on.",
    cadence: "Tomorrow · 9:00 PM IST",
    promptHint: "Which song still stops you mid-sentence?",
  },
  {
    id: "city-walks",
    title: "City Walks & Corners",
    subtitle: "For people who love neighbourhoods, late chai stalls, and quiet streets.",
    cadence: "Friday · 9:00 PM IST",
    promptHint: "Where do you go in your city when you want to think?",
  },
];

/** Fictional stand-ins. Replace with real server-side pairings in production. */
export const partners: PartnerPersona[] = [
  {
    id: "kabir-sethi",
    name: "Kabir Sethi",
    initials: "KS",
    age: 29,
    city: "Pune",
    gender: "Man",
    intention: "Something serious",
    interests: ["Night walks", "Old film songs", "Cooking", "Coffee"],
    bio: "I stay for the second half of a conversation. The first half is usually manners.",
    photos: [
      "/art/character-male.jpg",
      "/art/human-room-duo.jpg",
      "/art/human-wavelength.jpg",
      "/images/night-ritual.webp",
    ],
    openingLine: "I'm here. We can talk without names until the end.",
    replies: [
      "What made you come in tonight, honestly?",
      "I like that this ends. It keeps me from performing.",
      "Tell me something you would never put on a profile.",
      "If we both say yes, what should we talk about next?",
    ],
    deckAnswers: {
      "sunday-morning": "An early quiet walk",
      "social-energy": "Find one person to talk deeply with",
      "conflict-style": "Walk first, then talk",
      "ritual": "Cooking without a recipe",
    },
    scenarioAnswers: {
      "last-minute": "Turn it into a spontaneous solo dinner",
      "monsoon-evening": "Duck into the nearest chai stall",
      "first-meet": "Filter coffee and a walk",
    },
    dailyAnswer: "Finding an old Kishore Kumar track on a late cab ride home.",
  },
  {
    id: "ananya-rao",
    name: "Ananya Rao",
    initials: "AR",
    age: 27,
    city: "Bengaluru",
    gender: "Woman",
    intention: "Something serious",
    interests: ["Books", "Coffee", "Museums", "Night walks"],
    bio: "Architect by daylight, over-thinker of good playlists by night. Looking for unhurried company.",
    photos: [
      "/art/character-female.jpg",
      "/art/human-wavelength.jpg",
      "/art/human-room-duo.jpg",
      "/images/match-spark.webp",
    ],
    openingLine: "Glad we both made the 9 PM window. How was your day?",
    replies: [
      "That's a surprisingly honest answer for minute one.",
      "I prefer this over swiping—no pressure to sum yourself up in three photos.",
      "What's a place in your city that still feels underrated?",
      "Seven minutes goes fast when the conversation is actually real.",
    ],
    deckAnswers: {
      "sunday-morning": "A slow homemade breakfast",
      "social-energy": "Find one person to talk deeply with",
      "conflict-style": "Name it gently right away",
      "ritual": "An hour with a book or album",
    },
    scenarioAnswers: {
      "last-minute": "Stay in and enjoy the quiet",
      "monsoon-evening": "Take the long cab ride home with music",
      "first-meet": "A quiet bookshop or gallery",
    },
    dailyAnswer: "When someone sends a book quote without any context and it fits your exact week.",
  },
  {
    id: "dev-malhotra",
    name: "Dev Malhotra",
    initials: "DM",
    age: 31,
    city: "Mumbai",
    gender: "Man",
    intention: "Open to either",
    interests: ["Live music", "Street food", "Photography", "Poetry"],
    bio: "I shoot 35mm on weekends and still believe in showing up on time.",
    photos: [
      "/art/human-wavelength.jpg",
      "/art/character-male.jpg",
      "/images/night-ritual.webp",
      "/art/human-room-duo.jpg",
    ],
    openingLine: "Evening. Seven minutes on the clock—no small talk required.",
    replies: [
      "Wait, I love that. What got you into it?",
      "Mumbai at 9 PM feels like a different city once the traffic settles.",
      "Do you usually trust first impressions or second conversations?",
      "Would genuinely like to continue this if you're up for it.",
    ],
    deckAnswers: {
      "sunday-morning": "Sleeping past ten with chai",
      "social-energy": "Float between tables",
      "conflict-style": "Name it gently right away",
      "ritual": "An hour with a book or album",
    },
    scenarioAnswers: {
      "last-minute": "Turn it into a spontaneous solo dinner",
      "monsoon-evening": "Walk in it anyway",
      "first-meet": "Street food somewhere lively",
    },
    dailyAnswer: "Good light at 5:30 PM right after it rains.",
  },
  {
    id: "samira-menon",
    name: "Samira Menon",
    initials: "SM",
    age: 26,
    city: "Kochi",
    gender: "Nonbinary",
    intention: "Friendship first",
    interests: ["Trekking", "Poetry", "Cooking", "Live music"],
    bio: "Collected too many half-read novels and spice jars. Big fan of long train journeys.",
    photos: [
      "/art/character-female.jpg",
      "/images/match-spark.webp",
      "/art/human-wavelength.jpg",
      "/art/human-room-duo.jpg",
    ],
    openingLine: "Hey—nice to meet your words before your face.",
    replies: [
      "Same here. It's weirdly calming not knowing who's on the other side yet.",
      "What's something you've changed your mind about this year?",
      "I always notice how people listen in text—you actually ask questions.",
      "Hope we get to keep talking after the bell.",
    ],
    deckAnswers: {
      "sunday-morning": "A slow homemade breakfast",
      "social-energy": "Leave a little early for air",
      "conflict-style": "Write it out so I'm clear",
      "ritual": "Cooking without a recipe",
    },
    scenarioAnswers: {
      "last-minute": "Text a friend to come over",
      "monsoon-evening": "Duck into the nearest chai stall",
      "first-meet": "Filter coffee and a walk",
    },
    dailyAnswer: "Fresh cardamom in evening tea when the power goes out.",
  },
];

/** Default primary stand-in for backward compatibility. */
export const partner = partners[0];

export function getPartnerById(id: string): PartnerPersona {
  return partners.find((item) => item.id === id) ?? partners[0];
}

export function computeSharedSignals(
  profile: Profile | null,
  wavelength: WavelengthAnswers,
  candidate: PartnerPersona,
): string[] {
  const signals: string[] = [];
  if (profile) {
    if (profile.city === candidate.city) signals.push(`Both in ${candidate.city}`);
    if (profile.intention === candidate.intention) signals.push(candidate.intention);
    for (const interest of profile.interests) {
      if (candidate.interests.includes(interest)) signals.push(interest);
    }
  }
  for (const card of personalityDeck) {
    if (wavelength.deck[card.id] && wavelength.deck[card.id] === candidate.deckAnswers[card.id]) {
      signals.push(wavelength.deck[card.id]);
    }
  }
  for (const card of scenarioPrompts) {
    if (wavelength.scenarios[card.id] && wavelength.scenarios[card.id] === candidate.scenarioAnswers[card.id]) {
      signals.push(wavelength.scenarios[card.id]);
    }
  }
  return Array.from(new Set(signals)).slice(0, 5);
}

export function pickPartner(profile: Profile | null, wavelength: WavelengthAnswers, excludeIds: string[] = []): PartnerPersona {
  const pool = partners.filter((p) => !excludeIds.includes(p.id));
  const candidates = pool.length > 0 ? pool : partners;

  if (!profile) return candidates[0];

  const eligible = candidates.filter(
    (c) =>
      profile.seeking.includes(c.gender) &&
      c.age >= profile.ageMin &&
      c.age <= profile.ageMax
  );
  const rankedPool = eligible.length > 0 ? eligible : candidates;

  const scored = rankedPool.map((candidate) => {
    let score = 0;
    if (profile.seeking.includes(candidate.gender)) score += 30;
    if (candidate.age >= profile.ageMin && candidate.age <= profile.ageMax) score += 20;
    if (profile.city === candidate.city) score += 15;
    if (profile.intention === candidate.intention) score += 25;
    else if (profile.intention === "Open to either" || candidate.intention === "Open to either") score += 16;
    score += computeSharedSignals(profile, wavelength, candidate).length * 6;
    return { candidate, score };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored[0]?.candidate ?? candidates[0];
}
