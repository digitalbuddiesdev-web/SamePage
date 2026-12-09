"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  computeSharedSignals,
  getPartnerById,
  pickPartner,
  roomMs,
  themedNights,
} from "./sample";
import type {
  ChatMessage,
  MatchThread,
  ModerationReport,
  Night,
  NightPhase,
  NightRecord,
  PreviewState,
  Profile,
  RoomMode,
  Vote,
  WavelengthAnswers,
} from "./types";
import { createClient as createSupabaseClient } from "./supabase/client";

const storageKey = "same-page.platform.v2";
const legacyStorageKey = "same-page.preview.v1";

function emptyWavelength(): WavelengthAnswers {
  return {
    deck: {},
    scenarios: {},
    dailyQuestion: "",
  };
}

function emptyNight(partnerId = "kabir-sethi", partnerAgrees = true, mode: RoomMode = "text"): Night {
  return {
    phase: "idle",
    roomId: undefined,
    mode,
    partnerId,
    themeTitle: themedNights[0].title,
    startedAt: null,
    ended: false,
    yourVote: null,
    partnerAgrees,
    messages: [],
    repliesSent: 0,
    reported: false,
  };
}

const emptyState: PreviewState = {
  profile: null,
  wavelength: emptyWavelength(),
  night: emptyNight(),
  matches: [],
  history: [],
  reports: [],
  doorOverride: "auto",
  demoMode: false,
};

type Store = {
  ready: boolean;
  state: PreviewState;
  partnerTyping: boolean;
  saveProfile: (profile: Profile) => void;
  setDeckAnswer: (cardId: string, option: string) => void;
  setScenarioAnswer: (cardId: string, option: string) => void;
  setDailyQuestion: (answer: string) => void;
  setDoorOverride: (mode: "auto" | "open") => void;
  setDemoMode: (on: boolean) => void;
  setRoomMode: (mode: RoomMode) => void;
  joinQueue: (mode?: RoomMode) => void;
  skipStranger: () => void;
  leaveQueue: () => void;
  beginRoom: () => void;
  sendRoomMessage: (text: string) => void;
  endRoom: () => void;
  setPartnerAgrees: (agrees: boolean) => void;
  vote: (choice: Vote) => void;
  decideAgain: () => void;
  sendThreadMessage: (partnerId: string, text: string) => void;
  blockPartner: (partnerId: string) => void;
  reportAndLeave: (reason: string, note: string) => void;
  swipeAction: (partnerId: string, action: "like" | "super" | "pass", note?: string) => { matched: boolean };
  resetNight: () => void;
  deletePreview: () => void;
  deleteMyAccount: () => Promise<void>;
};

const StoreContext = createContext<Store | null>(null);

function isPreviewState(value: unknown): value is PreviewState {
  if (!value || typeof value !== "object") return false;
  const record = value as PreviewState;
  return Boolean(
    record.night &&
      typeof record.night.phase === "string" &&
      Array.isArray(record.matches) &&
      record.wavelength,
  );
}

function migrateLegacy(raw: string): PreviewState | null {
  try {
    const parsed = JSON.parse(raw) as {
      profile?: Profile | null;
      night?: Partial<Night>;
      thread?: { messages?: ChatMessage[]; blocked?: boolean } | null;
    };
    if (!parsed || typeof parsed !== "object" || !parsed.night) return null;
    const migratedMatches: MatchThread[] = parsed.thread
      ? [
          {
            partnerId: "kabir-sethi",
            matchedAt: Date.now(),
            themeTitle: themedNights[0].title,
            sharedSignals: ["Night walks", "Old film songs"],
            messages: parsed.thread.messages ?? [],
            blocked: Boolean(parsed.thread.blocked),
          },
        ]
      : [];
    return {
      profile: parsed.profile ?? null,
      wavelength: emptyWavelength(),
      night: {
        ...emptyNight(),
        ...parsed.night,
        partnerId: "kabir-sethi",
        themeTitle: themedNights[0].title,
      },
      matches: migratedMatches,
      history: [],
      reports: [],
      doorOverride: "auto",
      demoMode: false,
    };
  } catch {
    return null;
  }
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [state, setState] = useState<PreviewState>(emptyState);
  const [partnerTyping, setPartnerTyping] = useState(false);
  const replyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed: unknown = JSON.parse(raw);
        if (isPreviewState(parsed)) {
          setState(parsed);
          setReady(true);
          return;
        }
      }
      const legacyRaw = localStorage.getItem(legacyStorageKey);
      if (legacyRaw) {
        const migrated = migrateLegacy(legacyRaw);
        if (migrated) setState(migrated);
      }
    } catch {
      setState(emptyState);
    }
    setReady(true);
  }, []);

  useEffect(() => {
    const supabase = createSupabaseClient();
    if (!supabase) return;
    let active = true;
    void supabase.auth.getUser().then(async ({ data }) => {
      if (!active || !data.user) return;
      const { data: row } = await supabase.from("profiles").select("*").eq("id", data.user.id).maybeSingle();
      if (!active || !row) return;
      const profile = row as unknown as {
        email?: string; date_of_birth?: string; name: string; gender: Profile["gender"]; seeking: Profile["seeking"];
        age_min: number; age_max: number; intention: Profile["intention"]; city: string; interests: string[]; bio: string; wavelength?: WavelengthAnswers;
      };
      setState((current) => ({
        ...current,
        profile: {
          email: profile.email ?? data.user.email ?? "",
          dateOfBirth: profile.date_of_birth ?? "",
          name: profile.name,
          gender: profile.gender,
          seeking: profile.seeking,
          ageMin: profile.age_min,
          ageMax: profile.age_max,
          intention: profile.intention,
          city: profile.city,
          interests: profile.interests,
          bio: profile.bio,
          photos: Array.isArray((profile as Record<string, unknown>).photos) ? (((profile as Record<string, unknown>).photos as string[])) : [],
          wavelength: profile.wavelength ?? emptyWavelength(),
        },
      }));
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!ready) return;
    localStorage.setItem(storageKey, JSON.stringify(state));
  }, [ready, state]);

  useEffect(() => {
    return () => {
      if (replyTimerRef.current !== null) window.clearTimeout(replyTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const roomId = state.night.roomId;
    const supabase = createSupabaseClient();
    if (!roomId || !supabase) return;
    let myUserId: string | null = null;
    void supabase.auth.getUser().then(({ data }) => {
      myUserId = data.user?.id ?? null;
    });
    const channel = supabase.channel(`room:${roomId}`).on("postgres_changes", { event: "INSERT", schema: "public", table: "room_messages", filter: `room_id=eq.${roomId}` }, (payload) => {
      const message = payload.new as { id: string; sender_id: string | null; sender_kind: "user" | "persona"; body: string; created_at: string };
      const from: "you" | "them" =
        message.sender_kind === "persona"
          ? "them"
          : myUserId && message.sender_id === myUserId
            ? "you"
            : "them";
      setState((current) => current.night.messages.some((item) => item.id === message.id) ? current : { ...current, night: { ...current.night, messages: [...current.night.messages, { id: message.id, from, text: message.body, at: Date.parse(message.created_at) }] } });
    }).subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [state.night.roomId]);

  const activeMatchIdsKey = state.matches
    .map((m) => m.matchId)
    .filter((id): id is string => Boolean(id))
    .join(",");

  useEffect(() => {
    const supabase = createSupabaseClient();
    if (!supabase || !activeMatchIdsKey) return;
    let myUserId: string | null = null;
    void supabase.auth.getUser().then(({ data }) => {
      myUserId = data.user?.id ?? null;
    });
    const matchIds = new Set(activeMatchIdsKey.split(","));
    const channel = supabase
      .channel(`matches:${activeMatchIdsKey}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "match_messages" },
        (payload) => {
          const msg = payload.new as {
            id: string;
            match_id: string;
            sender_id: string | null;
            sender_kind: "user" | "persona";
            body: string;
            created_at: string;
          };
          if (!matchIds.has(msg.match_id)) return;
          const from: "you" | "them" =
            msg.sender_kind === "persona"
              ? "them"
              : myUserId && msg.sender_id === myUserId
                ? "you"
                : "them";
          setState((current) => ({
            ...current,
            matches: current.matches.map((thread) =>
              thread.matchId === msg.match_id && !thread.messages.some((m) => m.id === msg.id)
                ? {
                    ...thread,
                    messages: [
                      ...thread.messages,
                      { id: msg.id, from, text: msg.body, at: Date.parse(msg.created_at) },
                    ],
                  }
                : thread
            ),
          }));
        }
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [activeMatchIdsKey]);

  const saveProfile = useCallback((profile: Profile) => {
    setState((current) => ({ ...current, profile }));
    const supabase = createSupabaseClient();
    if (!supabase) return;
    void supabase.auth.getUser().then(({ data }) => {
      if (!data.user) return;
      return supabase.from("profiles").upsert({
        id: data.user.id,
        email: profile.email || data.user.email,
        name: profile.name,
        date_of_birth: profile.dateOfBirth,
        gender: profile.gender,
        seeking: profile.seeking,
        age_min: profile.ageMin,
        age_max: profile.ageMax,
        intention: profile.intention,
        city: profile.city,
        interests: profile.interests,
        bio: profile.bio,
        photos: (profile.photos ?? []).filter((p) => p.startsWith("http")),
        wavelength: profile.wavelength ?? emptyWavelength(),
      });
    });
  }, []);

  const syncWavelength = useCallback((nextWavelength: WavelengthAnswers) => {
    const supabase = createSupabaseClient();
    if (!supabase) return;
    void supabase.auth.getUser().then(({ data }) => {
      if (!data.user) return;
      return supabase
        .from("profiles")
        .update({ wavelength: nextWavelength })
        .eq("id", data.user.id);
    });
  }, []);

  const setDeckAnswer = useCallback((cardId: string, option: string) => {
    setState((current) => {
      const nextWavelength: WavelengthAnswers = {
        ...current.wavelength,
        deck: { ...current.wavelength.deck, [cardId]: option },
      };
      syncWavelength(nextWavelength);
      return {
        ...current,
        wavelength: nextWavelength,
        profile: current.profile ? { ...current.profile, wavelength: nextWavelength } : null,
      };
    });
  }, [syncWavelength]);

  const setScenarioAnswer = useCallback((cardId: string, option: string) => {
    setState((current) => {
      const nextWavelength: WavelengthAnswers = {
        ...current.wavelength,
        scenarios: { ...current.wavelength.scenarios, [cardId]: option },
      };
      syncWavelength(nextWavelength);
      return {
        ...current,
        wavelength: nextWavelength,
        profile: current.profile ? { ...current.profile, wavelength: nextWavelength } : null,
      };
    });
  }, [syncWavelength]);

  const setDailyQuestion = useCallback((answer: string) => {
    setState((current) => {
      const nextWavelength: WavelengthAnswers = {
        ...current.wavelength,
        dailyQuestion: answer,
      };
      syncWavelength(nextWavelength);
      return {
        ...current,
        wavelength: nextWavelength,
        profile: current.profile ? { ...current.profile, wavelength: nextWavelength } : null,
      };
    });
  }, [syncWavelength]);

  const setDoorOverride = useCallback((mode: "auto" | "open") => {
    setState((current) => ({ ...current, doorOverride: mode }));
  }, []);

  const setDemoMode = useCallback((on: boolean) => {
    setState((current) => ({ ...current, demoMode: on }));
  }, []);

  const setRoomMode = useCallback((mode: RoomMode) => {
    setState((current) => ({
      ...current,
      night: { ...current.night, mode },
    }));
  }, []);

  const joinQueue = useCallback((mode?: RoomMode) => {
    let demo = false;
    setState((current) => {
      demo = current.demoMode;
      const existingIds = current.matches.map((m) => m.partnerId);
      const chosen = pickPartner(current.profile, current.wavelength, existingIds);
      const nextMode = mode ?? current.night.mode ?? "text";
      return {
        ...current,
        night: {
          ...emptyNight(chosen.id, current.night.partnerAgrees, nextMode),
          phase: "waiting",
        },
      };
    });
    if (demo) return;
    const supabase = createSupabaseClient();
    if (!supabase) return;
    void supabase.auth.getUser().then(async ({ data }) => {
      if (!data.user) return;
      const { data: roomId, error } = await supabase.rpc("join_queue", { p_theme: themedNights[0].title });
      if (error) return;
      if (roomId) setState((current) => (current.night.phase === "waiting" ? { ...current, night: { ...current.night, roomId: roomId as string } } : current));
    });
  }, []);

  const skipStranger = useCallback(() => {
    setPartnerTyping(false);
    let demo = false;
    setState((current) => {
      demo = current.demoMode;
      const excludeIds = [current.night.partnerId, ...current.matches.map((m) => m.partnerId)];
      const chosen = pickPartner(current.profile, current.wavelength, excludeIds);
      const nextMode = current.night.mode ?? "text";
      return {
        ...current,
        night: {
          ...emptyNight(chosen.id, current.night.partnerAgrees, nextMode),
          phase: "waiting",
        },
      };
    });
    if (demo) return;
    const supabase = createSupabaseClient();
    if (supabase) void supabase.rpc("leave_queue");
  }, []);

  const leaveQueue = useCallback(() => {
    let demo = false;
    setState((current) => { demo = current.demoMode; return { ...current, night: { ...current.night, phase: "idle" } }; });
    if (demo) return;
    const supabase = createSupabaseClient();
    if (supabase) void supabase.rpc("leave_queue");
  }, []);

  const beginRoom = useCallback(() => {
    let roomPartnerId = "kabir-sethi";
    let existingRoomId: string | undefined;
    let demo = false;

    setState((current) => {
      if (current.night.phase !== "waiting") return current;
      demo = current.demoMode;
      roomPartnerId = current.night.partnerId;
      existingRoomId = current.night.roomId;
      if (demo) {
        const persona = getPartnerById(roomPartnerId);
        const opening: ChatMessage = { id: "opening", from: "them", text: persona.openingLine, at: Date.now() };
        return { ...current, night: { ...current.night, phase: "room", roomId: undefined, startedAt: Date.now(), ended: false, messages: [opening], yourVote: null, reported: false } };
      }
      return current; // real mode: room will load from Supabase when matched
    });
    if (demo) return;
    const supabase = createSupabaseClient();
    if (!supabase) return;
    void supabase.auth.getUser().then(async ({ data }) => {
      if (!data.user) return;
      const { data: current } = await supabase.auth.getSession();
      if (!current.session) return;
      let roomId = existingRoomId;
      if (!roomId) {
        // check if we were already paired into a real room
        const { data: found } = await supabase.from("rooms").select("id").in("status", ["active", "reveal"]).or(`user_a.eq.${data.user.id},user_b.eq.${data.user.id}`).order("started_at", { ascending: false }).limit(1).maybeSingle();
        roomId = (found?.id as string | undefined) ?? undefined;
      }
      if (!roomId) return; // still waiting for a real match
      const { data: room } = await supabase.from("rooms").select("id,status,started_at,ends_at,persona_id,persona_agrees,theme_title").eq("id", roomId).maybeSingle();
      if (!room) return;
      const { data: messages } = await supabase.from("room_messages").select("id,sender_id,sender_kind,body,created_at").eq("room_id", roomId).order("created_at", { ascending: true });
      setState((snapshot) => (snapshot.demoMode ? snapshot : { ...snapshot, night: { ...snapshot.night, phase: room.status === "reveal" ? "reveal" : "room", roomId, startedAt: Date.parse(room.started_at), themeTitle: room.theme_title, partnerAgrees: room.persona_agrees, messages: (messages ?? []).map((message) => ({ id: message.id, from: message.sender_kind === "user" && message.sender_id === data.user!.id ? "you" : "them", text: message.body, at: Date.parse(message.created_at) })) } }));
    });
  }, []);

  const triggerPartnerReply = useCallback(
    async (partnerId: string, message: string, repliesSent: number, mode: "room" | "thread") => {
      setPartnerTyping(true);
      let replyText: string | null = null;
      try {
        const res = await fetch("/api/room/reply", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ partnerId, message, repliesSent, mode }),
        });
        if (res.ok) {
          const data = (await res.json()) as { reply: string | null };
          replyText = data.reply;
        }
      } catch {
        const persona = getPartnerById(partnerId);
        replyText = mode === "room" ? (persona.replies[repliesSent] ?? null) : null;
      }

      if (!replyText) {
        setPartnerTyping(false);
        return;
      }

      if (replyTimerRef.current !== null) window.clearTimeout(replyTimerRef.current);
      replyTimerRef.current = window.setTimeout(() => {
        setPartnerTyping(false);
        const replyMessage: ChatMessage = {
          id: `${mode === "thread" ? "thread-" : ""}them-${Date.now()}`,
          from: "them",
          text: replyText!,
          at: Date.now(),
        };
        setState((current) => {
          if (mode === "room") {
            if (current.night.phase !== "room" || current.night.ended) return current;
            return {
              ...current,
              night: {
                ...current.night,
                repliesSent: current.night.repliesSent + 1,
                messages: [...current.night.messages, replyMessage],
              },
            };
          }
          return {
            ...current,
            matches: current.matches.map((m) =>
              m.partnerId === partnerId && !m.blocked
                ? { ...m, messages: [...m.messages, replyMessage] }
                : m,
            ),
          };
        });
      }, 950);
    },
    [],
  );

  const sendRoomMessage = useCallback(
    (text: string) => {
      const trimmed = text.trim();
      if (!trimmed) return;
      const yours: ChatMessage = {
        id: `you-${Date.now()}`,
        from: "you",
        text: trimmed,
        at: Date.now(),
      };
      let snapshotPartnerId = "kabir-sethi";
      let snapshotRepliesSent = 0;
      let snapshotRoomId: string | undefined;
      let shouldReply = false;
      let demo = false;

      setState((current) => {
        if (current.night.phase !== "room" || current.night.ended) return current;
        snapshotPartnerId = current.night.partnerId;
        snapshotRepliesSent = current.night.repliesSent;
        snapshotRoomId = current.night.roomId;
        shouldReply = true;
        demo = current.demoMode;
        // Real (non-demo) room messages come back via realtime; avoid duplicate optimistic+DB copies.
        if (!demo && current.night.roomId) return current;
        return {
          ...current,
          night: {
            ...current.night,
            messages: [...current.night.messages, yours],
          },
        };
      });

      const supabase = createSupabaseClient();
      if (!demo && snapshotRoomId && supabase) {
        void supabase.rpc("send_room_message", { p_room: snapshotRoomId, p_body: trimmed });
      } else if (shouldReply) {
        void triggerPartnerReply(snapshotPartnerId, trimmed, snapshotRepliesSent, "room");
      }
    },
    [triggerPartnerReply],
  );

  const endRoom = useCallback(() => {
    setPartnerTyping(false);
    let roomId: string | undefined;
    let demo = false;
    setState((current) => {
      if (current.night.phase !== "room") return current;
      roomId = current.night.roomId;
      demo = current.demoMode || !current.night.roomId;
      return { ...current, night: { ...current.night, phase: "reveal", ended: true } };
    });
    const supabase = createSupabaseClient();
    if (!demo && supabase && roomId) void supabase.rpc("end_room", { p_room: roomId });
  }, []);

  const setPartnerAgrees = useCallback((agrees: boolean) => {
    let roomId: string | undefined;
    setState((current) => {
      roomId = current.night.roomId;
      return { ...current, night: { ...current.night, partnerAgrees: agrees } };
    });
    const supabase = createSupabaseClient();
    if (supabase && roomId) void supabase.rpc("set_persona_agrees", { p_room: roomId, p_agrees: agrees });
  }, []);

  const vote = useCallback((choice: Vote) => {
    let roomId: string | undefined;
    let demo = false;
    let sharedSignals: string[] = [];
    setState((current) => {
      if (current.night.phase !== "reveal" || current.night.yourVote) return current;
      roomId = current.night.roomId;
      demo = current.demoMode || !current.night.roomId;
      const persona = getPartnerById(current.night.partnerId);
      sharedSignals = computeSharedSignals(current.profile, current.wavelength, persona);
      if (!demo) {
        // Real room: record vote locally as pending; server decides mutual outcome.
        return { ...current, night: { ...current.night, yourVote: choice } };
      }
      const mutual = choice === "yes" && current.night.partnerAgrees;
      const newMatch: MatchThread | null = mutual
        ? { partnerId: persona.id, matchedAt: Date.now(), themeTitle: current.night.themeTitle, sharedSignals, messages: current.night.messages.map((m) => ({ ...m })), blocked: false }
        : null;
      const updatedMatches = newMatch ? [newMatch, ...current.matches.filter((m) => m.partnerId !== newMatch.partnerId)] : current.matches;
      const record: NightRecord = { id: `night-${Date.now()}`, dateLabel: new Date().toLocaleDateString("en-IN", { day: "numeric", month: "short" }), themeTitle: current.night.themeTitle, outcome: mutual ? "matched" : "closed", partnerName: mutual ? persona.name : undefined, messageCount: current.night.messages.length };
      return { ...current, night: { ...current.night, yourVote: choice, phase: mutual ? "matched" : "closed" }, matches: updatedMatches, history: [record, ...current.history].slice(0, 12) };
    });
    const supabase = createSupabaseClient();
    if (!demo && supabase && roomId) {
      void supabase.rpc("cast_vote", { p_room: roomId, p_choice: choice, p_shared_signals: sharedSignals }).then(({ data }) => {
        const result = typeof data === "string" ? data : null;
        if (result === "matched") {
          setState((current) => {
            if (current.night.roomId !== roomId) return current;
            const persona = getPartnerById(current.night.partnerId);
            const match: MatchThread = { matchId: undefined, partnerId: persona.id, matchedAt: Date.now(), themeTitle: current.night.themeTitle, sharedSignals, messages: current.night.messages.map((m) => ({ ...m })), blocked: false };
            return { ...current, night: { ...current.night, phase: "matched" }, matches: [match, ...current.matches.filter((m) => m.partnerId !== persona.id)] };
          });
        } else if (result === "closed") {
          setState((current) => (current.night.roomId === roomId ? { ...current, night: { ...current.night, phase: "closed" } } : current));
        }
        // "pending" means waiting for the other person; keep reveal state.
      });
    }
  }, []);

  const decideAgain = useCallback(() => {
    setState((current) => ({
      ...current,
      matches: current.matches.filter((m) => m.partnerId !== current.night.partnerId),
      night: {
        ...current.night,
        phase: "reveal",
        yourVote: null,
        reported: false,
      },
    }));
  }, []);

  const sendThreadMessage = useCallback(
    (partnerId: string, text: string) => {
      const trimmed = text.trim();
      if (!trimmed) return;
      const message: ChatMessage = {
        id: `thread-you-${Date.now()}`,
        from: "you",
        text: trimmed,
        at: Date.now(),
      };
      let threadCount = 0;
      let canReply = false;
      let matchId: string | undefined;

      setState((current) => {
        const target = current.matches.find((m) => m.partnerId === partnerId);
        if (!target || target.blocked) return current;
        canReply = true;
        matchId = target.matchId;
        threadCount = target.messages.filter((m) => m.id.startsWith("thread-them-")).length;
        return {
          ...current,
          matches: current.matches.map((m) =>
            m.partnerId === partnerId ? { ...m, messages: [...m.messages, message] } : m,
          ),
        };
      });

      const supabase = createSupabaseClient();
      if (canReply && matchId && supabase) {
        void supabase.rpc("send_match_message", { p_match: matchId, p_body: trimmed });
      } else if (canReply) {
        void triggerPartnerReply(partnerId, trimmed, threadCount, "thread");
      }
    },
    [triggerPartnerReply],
  );

  const blockPartner = useCallback((partnerId: string) => {
    let matchId: string | undefined;
    setState((current) => {
      matchId = current.matches.find((match) => match.partnerId === partnerId)?.matchId;
      return {
        ...current,
        matches: current.matches.map((m) =>
          m.partnerId === partnerId ? { ...m, blocked: true } : m,
        ),
      };
    });
    const supabase = createSupabaseClient();
    if (supabase && matchId) void supabase.rpc("block_match", { p_match: matchId });
  }, []);

  const reportAndLeave = useCallback((reason: string, note: string) => {
    setPartnerTyping(false);
    let roomId: string | undefined;
    let phase: NightPhase = "room";
    setState((current) => {
      roomId = current.night.roomId;
      phase = current.night.phase;
      const report: ModerationReport = {
        id: `rep-${Date.now()}`,
        at: Date.now(),
        reason,
        note: note.trim(),
        phase: current.night.phase,
      };
      const record: NightRecord = {
        id: `night-${Date.now()}`,
        dateLabel: new Date().toLocaleDateString("en-IN", { day: "numeric", month: "short" }),
        themeTitle: current.night.themeTitle,
        outcome: "reported",
        messageCount: current.night.messages.length,
      };
      return {
        ...current,
        night: { ...current.night, phase: "closed", ended: true, reported: true, yourVote: null },
        reports: [report, ...current.reports],
        history: [record, ...current.history].slice(0, 12),
      };
    });
    const supabase = createSupabaseClient();
    if (supabase && roomId) void supabase.rpc("report_room", { p_room: roomId, p_reason: reason, p_note: note.trim(), p_phase: phase });
  }, []);

  const resetNight = useCallback(() => {
    setPartnerTyping(false);
    setState((current) => ({
      ...current,
      night: emptyNight(current.night.partnerId, current.night.partnerAgrees),
    }));
  }, []);

  const deletePreview = useCallback(() => {
    setPartnerTyping(false);
    setState(emptyState);
    localStorage.removeItem(storageKey);
    localStorage.removeItem(legacyStorageKey);
  }, []);

  const swipeAction = useCallback(
    (partnerId: string, action: "like" | "super" | "pass", note = ""): { matched: boolean } => {
      const supabase = createSupabaseClient();
      if (supabase) {
        void supabase.rpc("record_swipe", {
          p_target_id: partnerId,
          p_action: action,
          p_note: note.trim(),
        });
      }

      if (action === "pass") {
        return { matched: false };
      }

      const persona = getPartnerById(partnerId);
      const willMatch = action === "super" || partnerId === "ananya-rao" || partnerId === "kabir-sethi";

      if (willMatch) {
        setState((current) => {
          if (current.matches.some((m) => m.partnerId === partnerId)) {
            return current;
          }
          const sharedSignals = computeSharedSignals(current.profile, current.wavelength, persona);
          const introMsg: ChatMessage[] = note.trim()
            ? [{ id: `thread-note-${Date.now()}`, from: "you", text: note.trim(), at: Date.now() }]
            : [];
          const nextMatch: MatchThread = {
            partnerId,
            matchedAt: Date.now(),
            themeTitle: action === "super" ? "Super Spark Reveal" : "Wavelength Swipe Match",
            sharedSignals,
            messages: introMsg,
            blocked: false,
          };
          return {
            ...current,
            matches: [nextMatch, ...current.matches],
          };
        });
      }

      return { matched: willMatch };
    },
    []
  );

  const deleteMyAccount = useCallback(async () => {
    const supabase = createSupabaseClient();
    if (supabase) {
      await supabase.rpc("delete_my_account");
      await supabase.auth.signOut();
    }
    deletePreview();
  }, [deletePreview]);

  const value = useMemo(
    () => ({
      ready,
      state,
      partnerTyping,
      saveProfile,
      setDeckAnswer,
      setScenarioAnswer,
      setDailyQuestion,
      setDoorOverride,
      setDemoMode,
      setRoomMode,
      joinQueue,
      skipStranger,
      leaveQueue,
      beginRoom,
      sendRoomMessage,
      endRoom,
      setPartnerAgrees,
      vote,
      decideAgain,
      sendThreadMessage,
      blockPartner,
      reportAndLeave,
      swipeAction,
      resetNight,
      deletePreview,
      deleteMyAccount,
    }),
    [ready, state, partnerTyping, saveProfile, setDeckAnswer, setScenarioAnswer, setDailyQuestion, setDoorOverride, setDemoMode, setRoomMode, joinQueue, skipStranger, leaveQueue, beginRoom, sendRoomMessage, endRoom, setPartnerAgrees, vote, decideAgain, sendThreadMessage, blockPartner, reportAndLeave, swipeAction, resetNight, deletePreview, deleteMyAccount],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const store = useContext(StoreContext);
  if (!store) throw new Error("useStore must be used inside StoreProvider");
  return store;
}

export function remainingMs(startedAt: number | null, ended: boolean, now: number) {
  if (ended || startedAt === null) return ended ? 0 : roomMs;
  return Math.max(0, roomMs - (now - startedAt));
}












