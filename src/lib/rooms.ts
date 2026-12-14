export type RoomSlug =
  | "velvet-blind-date"
  | "stargazer-lounge"
  | "honest-questions"
  | "midnight-music"
  | "rainy-chai-club"
  | "creative-sparks"
  | "night-film-club"
  | "city-night-owls";

export type RoomCategory = "one-to-one" | "group";

export type CuratedRoom = {
  slug: RoomSlug;
  index: string;
  category: RoomCategory;
  name: string;
  eyebrow: string;
  tagline: string;
  description: string;
  schedule: string;
  capacity: string;
  shardCount: number;
  seatsPerRoom: number;
  format: string;
  image: string;
  imageAlt: string;
  accent: string;
  accentSoft: string;
  vibeTags: readonly string[];
  prompts: readonly string[];
  hostAlias: string;
  openingLine: string;
  replies: readonly string[];
};

export const CURATED_ROOMS: readonly CuratedRoom[] = [
  {
    slug: "velvet-blind-date",
    index: "01",
    category: "one-to-one",
    name: "Velvet Blind Date",
    eyebrow: "SIGNATURE · 1-ON-1",
    tagline: "Seven anonymous minutes behind a frosted glass veil.",
    description:
      "Our flagship 9:00 PM IST room. Zero photos up front, conversation first, and mutual-only reveal when the timer hits zero.",
    schedule: "9:00 PM IST · Nightly",
    capacity: "2 per room · Auto-scaled",
    shardCount: 50,
    seatsPerRoom: 2,
    format: "Text or Veiled Video",
    image: "/rooms/velvet-blind-date.jpg",
    imageAlt: "Minimalist nocturnal lounge divided by a glowing frosted glass veil",
    accent: "#ff7fc4",
    accentSoft: "#727fff",
    vibeTags: ["Mutual Reveal", "7-Min Timer", "Blurred Default"],
    prompts: [
      "What made you skip swiping tonight?",
      "One small detail people notice about you late at night?",
      "Ideal first quiet plan if we both say yes?",
    ],
    hostAlias: "Velvet Echo",
    openingLine: "Seven minutes on the clock — no photos, no bios. How did your evening actually go?",
    replies: [
      "Honestly, that feels way more real than trading three dry lines on a swipe app.",
      "I’d pick a quiet café walk over a loud bar any night of the week.",
      "Funny how fast seven minutes goes when the conversation actually flows.",
    ],
  },
  {
    slug: "midnight-music",
    index: "02",
    category: "group",
    name: "Midnight Vinyl",
    eyebrow: "GROUP LOUNGE · SHARDED",
    tagline: "Trade songs, late-drive soundtracks, and album stories.",
    description:
      "A moody indigo listening room built for music lovers. Auto-sharded into lightweight rooms so everyone chats without lag.",
    schedule: "Open 24/7 · Peak 10 PM",
    capacity: "10 × 16 seats = 160",
    shardCount: 10,
    seatsPerRoom: 16,
    format: "Anonymous Audio & Text",
    image: "/rooms/midnight-music.jpg",
    imageAlt: "Moody futuristic vinyl listening lounge bathed in indigo and rose neon light",
    accent: "#727fff",
    accentSoft: "#9d8cff",
    vibeTags: ["Song Swaps", "Late Drives", "No Spoilers"],
    prompts: [
      "Drop the track you replay every time it rains.",
      "Old Bollywood classics or indie midnight albums?",
      "What’s a lyric that feels like it was written for you?",
    ],
    hostAlias: "Needle Drop",
    openingLine: "Turntable is warm. What song is playing in your head right now?",
    replies: [
      "Oh, that’s an instant playlist add. Good taste.",
      "A slow drive at 11 PM with that track queued up is undefeated.",
      "Music tells you more about someone in two minutes than a whole profile bio.",
    ],
  },
  {
    slug: "rainy-chai-club",
    index: "03",
    category: "group",
    name: "Rainy Chai Club",
    eyebrow: "GROUP LOUNGE · SHARDED",
    tagline: "Window-seat energy for stories, comfort food, and calm banter.",
    description:
      "Warm amber lighting, zero rush, and thoughtful prompts inspired by monsoon evenings. Balanced across multiple room instances.",
    schedule: "Open 24/7 · Peak 8 PM",
    capacity: "8 × 20 seats = 160",
    shardCount: 8,
    seatsPerRoom: 20,
    format: "Text-First Cozy Room",
    image: "/rooms/rainy-chai-club.jpg",
    imageAlt: "Cozy rain-streaked night window with a steaming ceramic cup of chai and warm lamp light",
    accent: "#f5b864",
    accentSoft: "#c98562",
    vibeTags: ["Slow Pace", "Warm Prompts", "Story Swap"],
    prompts: [
      "Adrak, elaichi, or filter coffee when the sky turns grey?",
      "What’s the most underrated quiet corner in your city?",
      "Tell one tiny good thing that happened this week.",
    ],
    hostAlias: "Monsoon Table",
    openingLine: "Pull up a window seat. Rain’s on the glass — adrak chai or coffee tonight?",
    replies: [
      "Warm cup + zero phone notifications is the peak evening reset.",
      "That sounds like the exact kind of corner you end up staying in for two hours.",
      "Funny how strangers share the best small stories when there’s no pressure.",
    ],
  },
  {
    slug: "creative-sparks",
    index: "04",
    category: "group",
    name: "Creative Sparks",
    eyebrow: "GROUP STUDIO · SHARDED",
    tagline: "For builders, artists, writers, and restless late-night minds.",
    description:
      "Share half-finished ideas, film obsessions, and bold what-ifs inside a luminous prism studio split into snappy shards.",
    schedule: "Open 24/7 · Peak 9:30 PM",
    capacity: "8 × 18 seats = 144",
    shardCount: 8,
    seatsPerRoom: 18,
    format: "Idea Prompts & Text",
    image: "/rooms/creative-sparks.jpg",
    imageAlt: "Minimalist nocturnal studio with floating translucent frosted glass prisms refracting light",
    accent: "#7be6d8",
    accentSoft: "#727fff",
    vibeTags: ["Late Builders", "Brainstorms", "Curiosity"],
    prompts: [
      "What passion project keeps tapping you on the shoulder?",
      "A film, book, or design that rewired how you see things?",
      "If you had one free weekend and zero rules, what do you make?",
    ],
    hostAlias: "Prism Desk",
    openingLine: "Lights are low, ideas are open. What are you quietly obsessed with building or learning?",
    replies: [
      "We should definitely compare notes on that before the room wraps.",
    ],
  },
  {
    slug: "stargazer-lounge",
    index: "05",
    category: "one-to-one",
    name: "Stargazer Lounge",
    eyebrow: "QUIET · 1-ON-1",
    tagline: "Slow astronomy, late-night questions, and calm silence.",
    description:
      "A curved glass rooftop observatory for unhurried one-on-one conversation under midnight starlight. Zero noise, zero pressure.",
    schedule: "Open 24/7 · Peak 10:30 PM",
    capacity: "2 per room · Auto-scaled",
    shardCount: 100,
    seatsPerRoom: 2,
    format: "Anonymous Text or Veiled Audio",
    image: "/rooms/stargazer-lounge.jpg",
    imageAlt: "Curved glass rooftop observatory at midnight under soft sapphire starlight",
    accent: "#6fa8ff",
    accentSoft: "#a78bfa",
    vibeTags: ["Calm Pace", "Deep Talks", "Night Sky"],
    prompts: [
      "What question about life keeps coming back to you at midnight?",
      "If you could wake up in any place on Earth tomorrow, where?",
      "Do you think silence with someone feels awkward or peaceful?",
    ],
    hostAlias: "North Star",
    openingLine: "Sky’s clear up here tonight. Are you a big-questions thinker or more in the moment?",
    replies: [
      "That answer tells me a lot — in a really good way.",
      "It’s rare finding someone who doesn’t rush past a quiet pause.",
      "I’d listen to a two-hour conversation about that without checking my phone once.",
    ],
  },
  {
    slug: "honest-questions",
    index: "06",
    category: "one-to-one",
    name: "Honest Questions",
    eyebrow: "SKIP SMALL TALK · 1-ON-1",
    tagline: "No 'hey what’s up'. Start directly with one real question.",
    description:
      "Two sculptural armchairs, warm coral lighting, and a deck of honest prompts designed to create instant closeness in minutes.",
    schedule: "9:00 PM IST · Nightly",
    capacity: "2 per room · Auto-scaled",
    shardCount: 80,
    seatsPerRoom: 2,
    format: "Prompt-Led 1-on-1",
    image: "/rooms/honest-questions.jpg",
    imageAlt: "Minimalist frosted glass lounge with two armchairs under warm coral light",
    accent: "#ff8a7a",
    accentSoft: "#ff7fc4",
    vibeTags: ["Real Talk", "No Small Talk", "Warm Glow"],
    prompts: [
      "What’s something people almost always misjudge about you?",
      "When did you last feel genuinely proud of yourself?",
      "What makes a conversation feel instantly safe to you?",
    ],
    hostAlias: "First Spark",
    openingLine: "Skipping small talk completely. What’s one thing you wish people asked you more often?",
    replies: [
      "Respect for answering that honestly on line one.",
      "That’s the kind of question that usually takes three dates to reach.",
      "Feels refreshing talking to someone who actually means what they type.",
    ],
  },
  {
    slug: "night-film-club",
    index: "07",
    category: "group",
    name: "Night Film Club",
    eyebrow: "GROUP LOUNGE · SHARDED",
    tagline: "Debate ending scenes, comfort rewatches, and cinema obsessives.",
    description:
      "A boutique midnight screening lounge for movie lovers. Share underrated recs, hot takes, and the films that stayed with you.",
    schedule: "Open 24/7 · Peak 9:30 PM",
    capacity: "10 × 18 seats = 180",
    shardCount: 10,
    seatsPerRoom: 18,
    format: "Cinema Prompts & Text",
    image: "/rooms/night-film-club.jpg",
    imageAlt: "Boutique midnight screening lounge bathed in warm amber and rose projector beams",
    accent: "#f4a261",
    accentSoft: "#e07a9a",
    vibeTags: ["Comfort Films", "Plot Twists", "Hot Takes"],
    prompts: [
      "A movie ending that lives rent-free in your head?",
      "Comfort rewatch when the week completely drains you?",
      "Drop one underrated film everyone in here needs to watch.",
    ],
    hostAlias: "Late Reel",
    openingLine: "Lights down, projector humming. What’s the last film that genuinely stuck with you?",
    replies: [
      "Instant watchlist add. That cinematography alone is unforgettable.",
      "Okay, hot take respected — I’m rewatching that this weekend.",
      "Nobody warns you how rare a great late-night film debate is.",
    ],
  },
  {
    slug: "city-night-owls",
    index: "08",
    category: "group",
    name: "City Night Owls",
    eyebrow: "2 AM GROUP · SHARDED",
    tagline: "For 2 AM thinkers, quiet drives, and strangers still awake.",
    description:
      "High-rise electric cyan skyline views with calm, witty banter for everyone who comes alive once the city finally slows down.",
    schedule: "Open 24/7 · Peak 12 AM",
    capacity: "12 × 20 seats = 240",
    shardCount: 12,
    seatsPerRoom: 20,
    format: "Sharded Night Chat",
    image: "/rooms/city-night-owls.jpg",
    imageAlt: "High-rise glass lounge overlooking a glowing cyan and indigo city skyline at 2 AM",
    accent: "#5eead4",
    accentSoft: "#6366f1",
    vibeTags: ["2 AM Crew", "City Lights", "Zero Rush"],
    prompts: [
      "What keeps you awake past midnight — work, thoughts, or peace?",
      "Favorite late-night drive song or snack?",
      "Describe your city at 2 AM in three words.",
    ],
    hostAlias: "Skyline 02",
    openingLine: "City’s finally quiet below us. Why are you still up tonight?",
    replies: [
      "2 AM peace is unmatched — zero expectations, zero pings.",
      "That’s a certified night-owl answer right there.",
      "Glad this room stays open when the rest of the world logs off.",
    ],
  },
];

export function getCuratedRoom(slug: string): CuratedRoom | undefined {
  return CURATED_ROOMS.find((room) => room.slug === slug);
}
