import type { genders, intentions } from "./sample";

export type Gender = (typeof genders)[number];
export type Intention = (typeof intentions)[number];
export type Vote = "yes" | "no";

export type WavelengthAnswers = {
  deck: Record<string, string>;
  scenarios: Record<string, string>;
  dailyQuestion: string;
};

export type Profile = {
  email: string;
  dateOfBirth: string;
  name: string;
  gender: Gender;
  seeking: Gender[];
  ageMin: number;
  ageMax: number;
  intention: Intention;
  city: string;
  interests: string[];
  bio: string;
  photos?: string[];
  wavelength?: WavelengthAnswers;
};

export type PartnerPersona = {
  id: string;
  name: string;
  initials: string;
  age: number;
  city: string;
  gender: Gender;
  intention: Intention;
  interests: string[];
  bio: string;
  photos?: string[];
  openingLine: string;
  replies: string[];
  deckAnswers: Record<string, string>;
  scenarioAnswers: Record<string, string>;
  dailyAnswer: string;
};

export type ChatMessage = {
  id: string;
  from: "you" | "them";
  text: string;
  at: number;
};

export type NightPhase = "idle" | "waiting" | "room" | "reveal" | "closed" | "matched";
export type RoomMode = "text" | "video";

export type Night = {
  roomId?: string;
  mode?: RoomMode;
  phase: NightPhase;
  partnerId: string;
  themeTitle: string;
  startedAt: number | null;
  ended: boolean;
  yourVote: Vote | null;
  /** Preview-only. Never rendered as "they said no". */
  partnerAgrees: boolean;
  messages: ChatMessage[];
  repliesSent: number;
  reported: boolean;
};

export type MatchThread = {
  matchId?: string;
  partnerId: string;
  matchedAt: number;
  themeTitle: string;
  sharedSignals: string[];
  messages: ChatMessage[];
  blocked: boolean;
  partnerProfile?: { id: string; name: string; bio?: string; city?: string; intention?: string; interests?: string[]; photos?: string[] };
};

export type NightRecord = {
  id: string;
  dateLabel: string;
  themeTitle: string;
  outcome: "matched" | "closed" | "reported";
  partnerName?: string;
  messageCount: number;
};

export type ModerationReport = {
  id: string;
  at: number;
  reason: string;
  note: string;
  phase: NightPhase;
};

export type PreviewState = {
  profile: Profile | null;
  wavelength: WavelengthAnswers;
  night: Night;
  matches: MatchThread[];
  history: NightRecord[];
  reports: ModerationReport[];
  doorOverride: "auto" | "open";
};
