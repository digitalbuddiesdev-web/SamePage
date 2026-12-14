export type RoomSlug =
  | "velvet-blind-date"
  | "midnight-music"
  | "rainy-chai-club"
  | "creative-sparks";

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
      "That’s genuinely cool — most people wait for permission to start something like that.",
      "Instant respect for anyone creating things after a long weekday.",
      "We should definitely compare notes on that before the room wraps.",
    ],
  },
];

export function getCuratedRoom(slug: string): CuratedRoom | undefined {
  return CURATED_ROOMS.find((room) => room.slug === slug);
}
