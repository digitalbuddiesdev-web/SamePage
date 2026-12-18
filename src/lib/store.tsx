"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { roomMs, themedNights } from "./sample";
import type { MatchThread, Night, PreviewState, Profile, RoomMode, Vote, WavelengthAnswers } from "./types";
import { createClient as createSupabaseClient } from "./supabase/client";

const storageKey = "same-page.ui.v1";
const emptyWavelength = (): WavelengthAnswers => ({ deck: {}, scenarios: {}, dailyQuestion: "" });
const emptyNight = (mode: RoomMode = "text"): Night => ({ phase: "idle", roomId: undefined, mode, partnerId: "pending", themeTitle: themedNights[0].title, startedAt: null, ended: false, yourVote: null, messages: [], repliesSent: 0, reported: false });
const emptyState: PreviewState = { profile: null, wavelength: emptyWavelength(), night: emptyNight(), matches: [], reports: [], doorOverride: "auto" };

type JoinArgs = { mode?: RoomMode; themeId?: string | null; themeTitle?: string };
type Store = {
  ready: boolean; state: PreviewState; partnerTyping: boolean; sessionEmail: string | null; sessionUserId: string | null; authLoading: boolean;
  refreshSession: () => Promise<void>;
  saveProfile: (profile: Profile) => Promise<string | null>;
  setDeckAnswer: (cardId: string, option: string) => void;
  setScenarioAnswer: (cardId: string, option: string) => void;
  setDailyQuestion: (answer: string) => void;
  setDoorOverride: (mode: "auto" | "open") => void;
  setRoomMode: (mode: RoomMode) => void;
  joinQueue: (mode?: RoomMode | JoinArgs) => Promise<string | null>;
  skipStranger: () => Promise<void>;
  leaveQueue: () => Promise<void>;
  beginRoom: () => Promise<boolean>;
  sendRoomMessage: (text: string) => Promise<string | null>;
  endRoom: () => Promise<void>;
  vote: (choice: Vote) => Promise<string | null>;
  sendThreadMessage: (partnerId: string, text: string) => Promise<void>;
  blockPartner: (partnerId: string) => Promise<void>;
  reportAndLeave: (reason: string, note: string) => void;
  swipeAction: (partnerId: string, action: "like" | "super" | "pass", note?: string) => Promise<{ matched: boolean; error: string | null }>;
  resetNight: () => void; deleteMyAccount: () => Promise<void>;
};
const StoreContext = createContext<Store | null>(null);
type ProfileRow = { email?: string | null; date_of_birth?: string | null; name?: string | null; gender?: Profile["gender"]; seeking?: Profile["seeking"]; age_min?: number | null; age_max?: number | null; intention?: Profile["intention"]; city?: string | null; interests?: string[] | null; bio?: string | null; photos?: unknown; wavelength?: WavelengthAnswers | null };
const profileFromRow = (row: ProfileRow, emailFallback: string): Profile => ({ email: row.email ?? emailFallback ?? "", dateOfBirth: row.date_of_birth ?? "", name: row.name ?? "", gender: row.gender as Profile["gender"], seeking: (row.seeking ?? []) as Profile["seeking"], ageMin: row.age_min ?? 21, ageMax: row.age_max ?? 35, intention: row.intention as Profile["intention"], city: row.city ?? "", interests: row.interests ?? [], bio: row.bio ?? "", photos: Array.isArray(row.photos) ? row.photos.filter((p): p is string => typeof p === "string") : [], wavelength: row.wavelength ?? emptyWavelength() });

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [state, setState] = useState<PreviewState>(emptyState);
  const [partnerTyping] = useState(false);
  const [sessionEmail, setSessionEmail] = useState<string | null>(null);
  const [sessionUserId, setSessionUserId] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  const refreshSession = useCallback(async () => {
    const supabase = createSupabaseClient();
    if (!supabase) { setAuthLoading(false); setReady(true); return; }
    setAuthLoading(true);
    const { data } = await supabase.auth.getSession();
    const user = data.session?.user ?? null;
    setSessionUserId(user?.id ?? null); setSessionEmail(user?.email ?? null);
    if (user) {
      const { data: row } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();
      setState((c) => ({ ...c, profile: row ? profileFromRow(row as ProfileRow, user.email ?? "") : null }));
    } else {
      setState((c) => ({ ...c, profile: null, matches: [], night: emptyNight() }));
    }
    setAuthLoading(false); setReady(true);
  }, []);
  useEffect(() => { void refreshSession(); }, [refreshSession]);
  useEffect(() => { const supabase = createSupabaseClient(); if (!supabase) return; const { data: sub } = supabase.auth.onAuthStateChange(() => { void refreshSession(); }); return () => sub.subscription.unsubscribe(); }, [refreshSession]);
  useEffect(() => { try { const raw = localStorage.getItem(storageKey); if (raw) { const p = JSON.parse(raw) as Partial<PreviewState>; setState((c) => ({ ...c, doorOverride: p.doorOverride === "open" ? "open" : "auto" })); } } catch {} }, []);
  useEffect(() => { if (ready) localStorage.setItem(storageKey, JSON.stringify({ doorOverride: state.doorOverride })); }, [ready, state.doorOverride]);

  useEffect(() => {
    const roomId = state.night.roomId; const supabase = createSupabaseClient(); if (!roomId || !supabase || !sessionUserId) return;
    const channel = supabase.channel(`room:${roomId}`).on("postgres_changes", { event: "INSERT", schema: "public", table: "room_messages", filter: `room_id=eq.${roomId}` }, (payload) => {
      const m = payload.new as { id: string; sender_id: string | null; sender_kind: string; body: string; created_at: string };
      const from: "you" | "them" = m.sender_kind === "user" && m.sender_id === sessionUserId ? "you" : "them";
      setState((c) => c.night.roomId !== roomId || c.night.messages.some((x) => x.id === m.id) ? c : { ...c, night: { ...c.night, messages: [...c.night.messages, { id: m.id, from, text: m.body, at: Date.parse(m.created_at) }] } });
    }).subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [state.night.roomId, sessionUserId]);

  const saveProfile = useCallback(async (profile: Profile) => {
    const supabase = createSupabaseClient(); if (!supabase || !sessionUserId) return "Sign in required.";
    const fields = { email: profile.email || sessionEmail, name: profile.name, date_of_birth: profile.dateOfBirth, gender: profile.gender, seeking: profile.seeking, age_min: profile.ageMin, age_max: profile.ageMax, intention: profile.intention, city: profile.city, interests: profile.interests, bio: profile.bio, photos: (profile.photos ?? []).filter((p) => p.startsWith("http")), wavelength: profile.wavelength ?? state.wavelength ?? emptyWavelength() };
    let error: { code?: string; message: string } | null = null;
    if (state.profile) {
      ({ error } = await supabase.from("profiles").update(fields).eq("id", sessionUserId));
    } else {
      ({ error } = await supabase.from("profiles").insert({ id: sessionUserId, ...fields }));
      if (error?.code === "23505") {
        ({ error } = await supabase.from("profiles").update(fields).eq("id", sessionUserId));
      }
    }
    if (error) return error.message; setState((c) => ({ ...c, profile })); return null;
  }, [sessionUserId, sessionEmail, state.profile, state.wavelength]);

  const syncWavelength = useCallback((next: WavelengthAnswers) => { const supabase = createSupabaseClient(); if (!supabase || !sessionUserId) return; void supabase.from("profiles").update({ wavelength: next }).eq("id", sessionUserId); }, [sessionUserId]);
  const setDeckAnswer = useCallback((cardId: string, option: string) => setState((c) => { const next = { ...c.wavelength, deck: { ...c.wavelength.deck, [cardId]: option } }; syncWavelength(next); return { ...c, wavelength: next, profile: c.profile ? { ...c.profile, wavelength: next } : null }; }), [syncWavelength]);
  const setScenarioAnswer = useCallback((cardId: string, option: string) => setState((c) => { const next = { ...c.wavelength, scenarios: { ...c.wavelength.scenarios, [cardId]: option } }; syncWavelength(next); return { ...c, wavelength: next, profile: c.profile ? { ...c.profile, wavelength: next } : null }; }), [syncWavelength]);
  const setDailyQuestion = useCallback((answer: string) => setState((c) => { const next = { ...c.wavelength, dailyQuestion: answer }; syncWavelength(next); return { ...c, wavelength: next, profile: c.profile ? { ...c.profile, wavelength: next } : null }; }), [syncWavelength]);
  const setDoorOverride = useCallback((mode: "auto" | "open") => setState((c) => ({ ...c, doorOverride: mode })), []);
  const setRoomMode = useCallback((mode: RoomMode) => setState((c) => ({ ...c, night: { ...c.night, mode } })), []);

  const joinQueue = useCallback(async (arg?: RoomMode | JoinArgs) => {
    const supabase = createSupabaseClient(); if (!supabase || !sessionUserId) return "Sign in required.";
    const opts: JoinArgs = typeof arg === "string" ? { mode: arg } : (arg ?? {});
    const nextMode = opts.mode ?? state.night.mode ?? "text";
    const themeTitle = opts.themeTitle ?? themedNights[0].title;
    setState((c) => ({ ...c, night: { ...emptyNight(nextMode), phase: "waiting", themeTitle } }));
    let roomId: string | null = null;
    let error: { message: string } | null = null;
    if (opts.themeId) {
      const r = await supabase.rpc("join_queue_themed", { p_theme: themeTitle, p_theme_id: opts.themeId });
      roomId = (r.data as string | null) ?? null; error = r.error;
      if (error) { // fallback for pre-migration DB
        const r2 = await supabase.rpc("join_queue", { p_theme: themeTitle });
        roomId = (r2.data as string | null) ?? null; error = r2.error;
      }
    } else {
      const r = await supabase.rpc("join_queue", { p_theme: themeTitle });
      roomId = (r.data as string | null) ?? null; error = r.error ? { message: r.error.message } : null;
    }
    if (error) { setState((c) => ({ ...c, night: { ...c.night, phase: "idle" } })); return error.message; }
    if (roomId) setState((c) => c.night.phase === "waiting" ? { ...c, night: { ...c.night, roomId } } : c);
    return null;
  }, [sessionUserId, state.night.mode]);
  const leaveQueue = useCallback(async () => { const supabase = createSupabaseClient(); if (supabase) await supabase.rpc("leave_queue"); setState((c) => ({ ...c, night: { ...c.night, phase: "idle", roomId: undefined } })); }, []);
  const skipStranger = useCallback(async () => { const supabase = createSupabaseClient(); const mode = state.night.mode ?? "text"; const roomId = state.night.roomId; const themeTitle = state.night.themeTitle; if (supabase && roomId) await supabase.rpc("end_room", { p_room: roomId }); if (supabase) await supabase.rpc("leave_queue"); setState((c) => ({ ...c, night: { ...emptyNight(mode), phase: "idle" } })); await joinQueue({ mode, themeTitle }); }, [state.night.mode, state.night.roomId, state.night.themeTitle, joinQueue]);

  const beginRoom = useCallback(async () => {
    const supabase = createSupabaseClient(); if (!supabase || !sessionUserId) return false;
    let roomId = state.night.roomId;
    if (!roomId) { const { data: found } = await supabase.from("rooms").select("id").in("status", ["active","reveal"]).or(`user_a.eq.${sessionUserId},user_b.eq.${sessionUserId}`).order("started_at", { ascending: false }).limit(1).maybeSingle(); roomId = (found?.id as string|undefined) ?? undefined; }
    if (!roomId) return false;
    const { data: room } = await supabase.from("rooms").select("id,status,started_at,ends_at,persona_id,persona_agrees,theme_title,user_a,user_b").eq("id", roomId).maybeSingle();
    if (!room) return false;
    const { data: messages } = await supabase.from("room_messages").select("id,sender_id,sender_kind,body,created_at").eq("room_id", roomId).order("created_at", { ascending: true });
    setState((c) => ({ ...c, night: { ...c.night, phase: room.status === "reveal" ? "reveal" : room.status === "closed" ? "closed" : "room", roomId, startedAt: Date.parse(room.started_at), themeTitle: room.theme_title ?? c.night.themeTitle, partnerId: room.persona_id || (room.user_a === sessionUserId ? room.user_b : room.user_a) || "pending", messages: ((messages ?? []) as Array<{id:string;sender_id:string|null;sender_kind:string;body:string;created_at:string}>).map((m) => ({ id: m.id, from: m.sender_kind === "user" && m.sender_id === sessionUserId ? "you" : "them", text: m.body, at: Date.parse(m.created_at) })) } }));
    return true;
  }, [sessionUserId, state.night.roomId]);

  const sendRoomMessage = useCallback(async (text: string) => {
    const trimmed = text.trim(); const roomId = state.night.roomId; const supabase = createSupabaseClient();
    if (!trimmed) return null;
    if (!roomId || !supabase) return "Not in a room.";
    const { error } = await supabase.rpc("send_room_message", { p_room: roomId, p_body: trimmed });
    return error?.message ?? null;
  }, [state.night.roomId]);
  const endRoom = useCallback(async () => { const roomId = state.night.roomId; setState((c) => c.night.phase !== "room" ? c : { ...c, night: { ...c.night, phase: "reveal", ended: true } }); const supabase = createSupabaseClient(); if (supabase && roomId) await supabase.rpc("end_room", { p_room: roomId }); }, [state.night.roomId]);
  const vote = useCallback(async (choice: Vote) => {
    const roomId = state.night.roomId; const supabase = createSupabaseClient();
    if (!roomId || !supabase || !sessionUserId) return "Not in a room.";
    setState((c) => c.night.yourVote ? c : ({ ...c, night: { ...c.night, yourVote: choice } }));
    const { data, error } = await supabase.rpc("cast_vote", { p_room: roomId, p_choice: choice, p_shared_signals: [] });
    if (error) {
      setState((c) => ({ ...c, night: { ...c.night, yourVote: null } }));
      return error.message;
    }
    const result = typeof data === "string" ? data : null;
    if (result === "matched") {
      const { data: matchRow } = await supabase.from("matches").select("id,room_id,user_a,user_b,shared_signals,created_at").or(`user_a.eq.${sessionUserId},user_b.eq.${sessionUserId}`).order("created_at", { ascending: false }).limit(1).maybeSingle();
      if (matchRow) {
        const partnerId = matchRow.user_a === sessionUserId ? matchRow.user_b : matchRow.user_a;
        const { data: partner } = await supabase.rpc("get_match_partner", { p_match: matchRow.id });
        const p = Array.isArray(partner) ? partner[0] : partner;
        const mapped: MatchThread = { matchId: matchRow.id, partnerId, matchedAt: Date.parse(matchRow.created_at), themeTitle: state.night.themeTitle, sharedSignals: Array.isArray(matchRow.shared_signals) ? matchRow.shared_signals : [], messages: state.night.messages.map((m) => ({ ...m })), blocked: false, partnerProfile: p ? { id: p.id, name: p.name, bio: p.bio, city: p.city, intention: p.intention, interests: p.interests ?? [], photos: p.photos ?? [] } : undefined };
        setState((c) => ({ ...c, night: { ...c.night, phase: "matched" }, matches: [mapped, ...c.matches.filter((m) => m.matchId !== mapped.matchId)] }));
      } else setState((c) => ({ ...c, night: { ...c.night, phase: "matched" } }));
    } else if (result === "closed") setState((c) => ({ ...c, night: { ...c.night, phase: "closed" } }));
    return null;
  }, [state.night.roomId, state.night.messages, state.night.themeTitle, sessionUserId]);
  const sendThreadMessage = useCallback(async (partnerId: string, text: string) => { const trimmed = text.trim(); const target = state.matches.find((m) => m.partnerId === partnerId || m.matchId === partnerId); const matchId = target?.matchId; const supabase = createSupabaseClient(); if (!trimmed || !matchId || !supabase) return; await supabase.rpc("send_match_message", { p_match: matchId, p_body: trimmed }); }, [state.matches]);
  const blockPartner = useCallback(async (partnerId: string) => { const target = state.matches.find((m) => m.partnerId === partnerId || m.matchId === partnerId); const matchId = target?.matchId; setState((c) => ({ ...c, matches: c.matches.map((m) => (m.partnerId === partnerId || m.matchId === partnerId) ? { ...m, blocked: true } : m) })); const supabase = createSupabaseClient(); if (supabase && matchId) await supabase.rpc("block_match", { p_match: matchId }); }, [state.matches]);
  const reportAndLeave = useCallback((reason: string, note: string) => { setState((c) => ({ ...c, night: { ...c.night, phase: "closed", ended: true, reported: true, yourVote: null }, reports: [{ id: `rep-${Date.now()}`, at: Date.now(), reason, note: note.trim(), phase: c.night.phase }, ...c.reports] })); }, []);
  const swipeAction = useCallback(async (partnerId: string, action: "like" | "super" | "pass", note = "") => {
    const supabase = createSupabaseClient();
    if (!supabase || !sessionUserId) return { matched: false, error: "Sign in required." };
    const { error } = await supabase.rpc("record_swipe", { p_target_id: partnerId, p_action: action, p_note: note.trim() });
    return { matched: false, error: error?.message ?? null };
  }, [sessionUserId]);
  const resetNight = useCallback(() => setState((c) => ({ ...c, night: emptyNight() })), []);
  const deleteMyAccount = useCallback(async () => { const supabase = createSupabaseClient(); if (supabase) { await supabase.rpc("delete_my_account"); await supabase.auth.signOut(); } setState((c) => ({ ...emptyState, doorOverride: c.doorOverride })); localStorage.removeItem(storageKey); }, []);

  const value = useMemo(() => ({ ready, state, partnerTyping, sessionEmail, sessionUserId, authLoading, refreshSession, saveProfile, setDeckAnswer, setScenarioAnswer, setDailyQuestion, setDoorOverride, setRoomMode, joinQueue, skipStranger, leaveQueue, beginRoom, sendRoomMessage, endRoom, vote, sendThreadMessage, blockPartner, reportAndLeave, swipeAction, resetNight, deleteMyAccount }), [ready, state, partnerTyping, sessionEmail, sessionUserId, authLoading, refreshSession, saveProfile, setDeckAnswer, setScenarioAnswer, setDailyQuestion, setDoorOverride, setRoomMode, joinQueue, skipStranger, leaveQueue, beginRoom, sendRoomMessage, endRoom, vote, sendThreadMessage, blockPartner, reportAndLeave, swipeAction, resetNight, deleteMyAccount]);
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}
export function useStore() { const store = useContext(StoreContext); if (!store) throw new Error("useStore must be used inside StoreProvider"); return store; }
export function remainingMs(startedAt: number | null, ended: boolean, now: number) { if (ended || startedAt === null) return ended ? 0 : roomMs; return Math.max(0, roomMs - (now - startedAt)); }
