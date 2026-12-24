"use client";

import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { RoomMiniGame } from "@/website/components/room-minigame";
import { LiveKitVeiledStage } from "@/website/components/livekit-veiled-stage";
import { VideoStage } from "@/website/components/video-stage";
import { useToast } from "@/website/components/toast";
import { detectContactDetail } from "@/lib/safety";
import { interestOptions, prompts } from "@/lib/sample";
import { playChime } from "@/lib/sound";
import { adjustTrustScore, getTrustScore } from "@/lib/trust";
import { createClient as createSupabaseClient } from "@/lib/supabase/client";

type InstantPhase = "lobby" | "searching" | "connected" | "ended";

type InstantMsg = {
  id: string;
  from: "you" | "them" | "system";
  text: string;
  at: number;
};

type LobbyPeer = {
  guestId: string;
  alias: string;
  interests: string[];
  mode: "text" | "video";
  status: "waiting" | "paired";
  joinedAt: number;
};

type RoomPair = {
  roomId: string;
  partnerGuestId: string;
  partnerAlias: string;
  sharedInterests: string[];
  isBotFallback?: boolean;
};

const ALIASES = [
  "Quiet Comet",
  "Amber Finch",
  "Silver Lantern",
  "Midnight Chai",
  "Velvet Echo",
  "Monsoon Drift",
  "Indigo Spark",
  "Dusk Horizon",
];

export function InstantChatScreen() {
  const prefersReducedMotion = useReducedMotion();
  const { toast } = useToast();
  const [guestId] = useState(() =>
    typeof crypto !== "undefined" ? crypto.randomUUID() : `guest-${Math.random().toString(36).slice(2)}`
  );
  const [myAlias] = useState(() => ALIASES[Math.floor(Math.random() * ALIASES.length)]);
  const [selectedInterests, setSelectedInterests] = useState<string[]>(["Night walks", "Coffee"]);
  const [customTag, setCustomTag] = useState("");
  const [chatMode, setChatMode] = useState<"text" | "veiled" | "video">("text");
  const videoMode = chatMode !== "text";
  const isNormalVideo = chatMode === "video";

  const [phase, setPhase] = useState<InstantPhase>("lobby");
  const [onlineCount, setOnlineCount] = useState(1);
  const [pair, setPair] = useState<RoomPair | null>(null);
  const [messages, setMessages] = useState<InstantMsg[]>([]);
  const [draft, setDraft] = useState("");
  const [guardrailError, setGuardrailError] = useState<string | null>(null);
  const [partnerTyping, setPartnerTyping] = useState(false);
  const [confirmNext, setConfirmNext] = useState(false);
  const [youKeep, setYouKeep] = useState(false);
  const [themKeep, setThemKeep] = useState(false);
  const [youClear, setYouClear] = useState(false);
  const [themClear, setThemClear] = useState(false);
  const [veilOfferLeft, setVeilOfferLeft] = useState(0);
  const [showBotOption, setShowBotOption] = useState(false);
  const [trustScore, setTrustScore] = useState(100);
  const [chatOpen, setChatOpen] = useState(false);
  const [seenPartnerCount, setSeenPartnerCount] = useState(0);
  const partnerMsgCount = useMemo(
    () => messages.filter((m) => m.from === "them").length,
    [messages]
  );
  const unreadCount = chatOpen ? 0 : Math.max(0, partnerMsgCount - seenPartnerCount);

  useEffect(() => {
    setTrustScore(getTrustScore());
  }, []);

  const lobbyRef = useRef<ReturnType<NonNullable<ReturnType<typeof createSupabaseClient>>["channel"]> | null>(null);
  const roomRef = useRef<ReturnType<NonNullable<ReturnType<typeof createSupabaseClient>>["channel"]> | null>(null);
  const transcriptRef = useRef<HTMLDivElement>(null);
  const typingTimerRef = useRef<number | null>(null);
  const youClearRef = useRef(false);

  useEffect(() => {
    youClearRef.current = youClear;
  }, [youClear]);

  useEffect(() => {
    if (!transcriptRef.current) return;
    transcriptRef.current.scrollTop = transcriptRef.current.scrollHeight;
  }, [messages.length, partnerTyping, chatOpen]);

  useEffect(() => {
    if (phase !== "connected" || veilOfferLeft <= 0 || (youClear && themClear)) return;
    const id = window.setInterval(() => {
      setVeilOfferLeft((prev) => {
        if (prev <= 1) {
          setYouClear(false);
          setThemClear(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase, veilOfferLeft, youClear, themClear]);

  const disconnectRoom = useCallback(() => {
    const supabase = createSupabaseClient();
    if (roomRef.current) {
      void roomRef.current.send({
        type: "broadcast",
        event: "anon",
        payload: { type: "leave", from: guestId },
      });
      if (supabase) void supabase.removeChannel(roomRef.current);
      roomRef.current = null;
    }
    setPartnerTyping(false);
  }, [guestId]);

  useEffect(() => {
    const onPageHide = () => disconnectRoom();
    window.addEventListener("pagehide", onPageHide);
    return () => {
      window.removeEventListener("pagehide", onPageHide);
      disconnectRoom();
    };
  }, [disconnectRoom]);

  const handlePartnerLeft = useCallback(() => {
    if (phase !== "connected" || !pair) return;
    setPartnerTyping(false);
    setVeilOfferLeft(0);
    setYouClear(false);
    setThemClear(false);
    setMessages((prev) => [
      ...prev,
      {
        id: `sys-left-${Date.now()}`,
        from: "system",
        text: `${pair.partnerAlias} left the room.`,
        at: Date.now(),
      },
    ]);
    setPhase("ended");
    toast({
      title: `${pair.partnerAlias} left the room`,
      description: "Tap 'Look for a new stranger' to match again.",
      tone: "info",
    });
  }, [phase, pair, toast]);

  const enterBotFallback = useCallback(() => {
    disconnectRoom();
    const fallbackAlias = ALIASES.find((a) => a !== myAlias) ?? "Silver Lantern";
    setPair({
      roomId: `sim-${Date.now()}`,
      partnerGuestId: "sim-stranger",
      partnerAlias: fallbackAlias,
      sharedInterests: selectedInterests.slice(0, 2),
      isBotFallback: true,
    });
    setMessages([
      {
        id: `sys-${Date.now()}`,
        from: "system",
        text: `Connected with ${fallbackAlias} (solo practice mode while waiting for live peers).`,
        at: Date.now(),
      },
      {
        id: `them-${Date.now() + 1}`,
        from: "them",
        text: "Hey—no names, no pressure. What's keeping you up tonight?",
        at: Date.now() + 1,
      },
    ]);
    setYouKeep(false);
    setThemKeep(false);
    setYouClear(false);
    setThemClear(false);
    setConfirmNext(false);
    setPhase("connected");
  }, [disconnectRoom, myAlias, selectedInterests]);

  // Lobby Presence + Deterministic Pairing when searching
  useEffect(() => {
    if (phase !== "searching") return;
    setShowBotOption(false);
    const botTimer = window.setTimeout(() => setShowBotOption(true), 5000);

    const supabase = createSupabaseClient();
    if (!supabase) {
      return () => window.clearTimeout(botTimer);
    }

    const searchStart = Date.now();
    const channel = supabase.channel("lobby:instant-omegle", {
      config: { presence: { key: guestId }, broadcast: { self: false } },
    });

    const tryMatch = () => {
      const state = channel.presenceState<LobbyPeer>();
      const waitingPeers: LobbyPeer[] = [];
      let total = 0;

      for (const entries of Object.values(state)) {
        for (const p of entries) {
          total += 1;
          if (p.guestId !== guestId && p.status === "waiting") {
            waitingPeers.push(p);
          }
        }
      }
      setOnlineCount(Math.max(1, total));

      if (waitingPeers.length === 0) return;

      const allowAny = Date.now() - searchStart > 3500;
      const scored = waitingPeers
        .map((peer) => {
          const shared = peer.interests.filter((t) => selectedInterests.includes(t));
          return { peer, shared };
        })
        .filter((item) => item.shared.length > 0 || allowAny)
        .sort((a, b) => b.shared.length - a.shared.length || a.peer.joinedAt - b.peer.joinedAt);

      const best = scored[0];
      if (!best) return;

      if (guestId > best.peer.guestId) {
        const roomId = [guestId, best.peer.guestId].sort().join("-");
        void channel.send({
          type: "broadcast",
          event: "pair_offer",
          payload: {
            to: best.peer.guestId,
            from: guestId,
            fromAlias: myAlias,
            roomId,
            sharedInterests: best.shared,
          },
        });
        setPair({
          roomId,
          partnerGuestId: best.peer.guestId,
          partnerAlias: best.peer.alias,
          sharedInterests: best.shared,
        });
        setMessages([
          {
            id: `sys-${Date.now()}`,
            from: "system",
            text: `You're now chatting with ${best.peer.alias}. Say hi!`,
            at: Date.now(),
          },
        ]);
        setYouKeep(false);
        setThemKeep(false);
        setConfirmNext(false);
        setPhase("connected");
      }
    };

    channel
      .on("presence", { event: "sync" }, tryMatch)
      .on("broadcast", { event: "pair_offer" }, ({ payload }) => {
        const offer = payload as {
          to: string;
          from: string;
          fromAlias: string;
          roomId: string;
          sharedInterests: string[];
        };
        if (offer.to !== guestId) return;
        setPair({
          roomId: offer.roomId,
          partnerGuestId: offer.from,
          partnerAlias: offer.fromAlias,
          sharedInterests: offer.sharedInterests ?? [],
        });
        setMessages([
          {
            id: `sys-${Date.now()}`,
            from: "system",
            text: `You're now chatting with ${offer.fromAlias}. Say hi!`,
            at: Date.now(),
          },
        ]);
        setYouKeep(false);
        setThemKeep(false);
        setConfirmNext(false);
        setPhase("connected");
      })
      .subscribe(async (status) => {
        if (status === "SUBSCRIBED") {
          await channel.track({
            guestId,
            alias: myAlias,
            interests: selectedInterests,
            mode: videoMode ? "video" : "text",
            status: "waiting",
            joinedAt: Date.now(),
          } satisfies LobbyPeer);
        }
      });

    lobbyRef.current = channel;
    const retryInterval = window.setInterval(tryMatch, 2000);

    return () => {
      window.clearTimeout(botTimer);
      window.clearInterval(retryInterval);
      lobbyRef.current = null;
      void supabase.removeChannel(channel);
    };
  }, [phase, guestId, myAlias, selectedInterests, videoMode]);

  // Ephemeral Room Channel when connected to a real stranger
  useEffect(() => {
    if (phase !== "connected" || !pair || pair.isBotFallback) return;
    const supabase = createSupabaseClient();
    if (!supabase) return;

    const channel = supabase
      .channel(`instant-room:${pair.roomId}`, { config: { broadcast: { self: false } } })
      .on("broadcast", { event: "anon" }, ({ payload }) => {
        const msg = payload as
          | { type: "chat"; id: string; from: string; text: string; at: number }
          | { type: "typing"; from: string; isTyping: boolean }
          | { type: "keep_yes"; from: string }
          | { type: "offer_clear"; from: string }
          | { type: "leave"; from: string };
        if (msg.from === guestId) return;

        if (msg.type === "chat") {
          setPartnerTyping(false);
          playChime("message");
          setMessages((prev) =>
            prev.some((m) => m.id === msg.id)
              ? prev
              : [...prev, { id: msg.id, from: "them", text: msg.text, at: msg.at }]
          );
        } else if (msg.type === "typing") {
          setPartnerTyping(msg.isTyping);
        } else if (msg.type === "keep_yes") {
          setThemKeep(true);
          playChime("spark");
        } else if (msg.type === "offer_clear") {
          setThemClear(true);
          if (youClearRef.current) {
            setVeilOfferLeft(0);
            playChime("match");
            toast({ title: "✦ Veil lifted!", description: "Both feeds are now clear.", tone: "spark" });
          } else {
            setVeilOfferLeft(7);
            playChime("spark");
            toast({
              title: `${pair.partnerAlias} peeled the veil!`,
              description: "Tap 'Peel veil too' within 7s to reveal.",
              tone: "spark",
              durationMs: 6500,
            });
          }
        } else if (msg.type === "leave") {
          setPartnerTyping(false);
          setVeilOfferLeft(0);
          setYouClear(false);
          setThemClear(false);
          setMessages((prev) => [
            ...prev,
            {
              id: `sys-left-${Date.now()}`,
              from: "system",
              text: `${pair.partnerAlias} skipped this chat.`,
              at: Date.now(),
            },
          ]);
          setPhase("ended");
          toast({
            title: `${pair.partnerAlias} skipped this chat`,
            description: "Tap 'Look for a new stranger' to match again.",
            tone: "info",
          });
        }
      })
      .subscribe();

    roomRef.current = channel;
    return () => {
      roomRef.current = null;
      void supabase.removeChannel(channel);
    };
  }, [phase, pair, guestId, toast]);

  const handleNextStranger = useCallback(() => {
    if (phase === "connected" && !confirmNext) {
      setConfirmNext(true);
      return;
    }
    disconnectRoom();
    setPair(null);
    setMessages([]);
    setConfirmNext(false);
    setYouKeep(false);
    setThemKeep(false);
    setYouClear(false);
    setThemClear(false);
    setVeilOfferLeft(0);
    setPhase("searching");
  }, [phase, confirmNext, disconnectRoom]);

  useEffect(() => {
    function onEsc(e: KeyboardEvent) {
      if (e.key === "Escape" && (phase === "connected" || phase === "ended")) {
        handleNextStranger();
      }
    }
    window.addEventListener("keydown", onEsc);
    return () => window.removeEventListener("keydown", onEsc);
  }, [phase, handleNextStranger]);

  function toggleTag(tag: string) {
    setSelectedInterests((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag].slice(0, 6)
    );
  }

  function addCustomTag(e: FormEvent) {
    e.preventDefault();
    const clean = customTag.trim();
    if (!clean) return;
    if (!selectedInterests.includes(clean)) {
      setSelectedInterests((prev) => [...prev, clean].slice(0, 6));
    }
    setCustomTag("");
  }

  function handleDraftChange(val: string) {
    setDraft(val);
    if (guardrailError) setGuardrailError(null);
    if (roomRef.current && pair && !pair.isBotFallback) {
      void roomRef.current.send({
        type: "broadcast",
        event: "anon",
        payload: { type: "typing", from: guestId, isTyping: val.trim().length > 0 },
      });
      if (typingTimerRef.current) window.clearTimeout(typingTimerRef.current);
      typingTimerRef.current = window.setTimeout(() => {
        void roomRef.current?.send({
          type: "broadcast",
          event: "anon",
          payload: { type: "typing", from: guestId, isTyping: false },
        });
      }, 1500);
    }
  }

  const sendTextDirect = useCallback(
    async (rawText: string) => {
      const trimmed = rawText.trim();
      if (!trimmed || phase !== "connected" || !pair) return;

      const blocked = detectContactDetail(trimmed);
      if (blocked) {
        setGuardrailError(blocked);
        return;
      }

      const msgId = `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const at = Date.now();
      setMessages((prev) => [...prev, { id: msgId, from: "you", text: trimmed, at }]);
      setGuardrailError(null);
      setConfirmNext(false);
      setTrustScore(adjustTrustScore(1));

      if (pair.isBotFallback) {
        setPartnerTyping(true);
        try {
          const res = await fetch("/api/room/reply", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              partnerId: "ananya-rao",
              message: trimmed,
              repliesSent: messages.filter((m) => m.from === "you").length,
              mode: "room",
            }),
          });
          const data = (await res.json()) as { reply?: string | null };
          window.setTimeout(() => {
            setPartnerTyping(false);
            const replyText = data.reply || "That's a really honest thought. Tell me more about that.";
            setMessages((prev) => [
              ...prev,
              { id: `them-${Date.now()}`, from: "them", text: replyText, at: Date.now() },
            ]);
          }, 700);
        } catch {
          setPartnerTyping(false);
        }
        return;
      }

      if (roomRef.current) {
        await roomRef.current.send({
          type: "broadcast",
          event: "anon",
          payload: { type: "chat", id: msgId, from: guestId, text: trimmed, at },
        });
      }
    },
    [guestId, messages, pair, phase]
  );

  async function sendMessage(e: FormEvent) {
    e.preventDefault();
    if (!draft.trim()) return;
    const text = draft;
    setDraft("");
    await sendTextDirect(text);
  }

  function handleKeepMatch() {
    setYouKeep(true);
    if (pair?.isBotFallback) {
      setThemKeep(true);
      toast({ title: "✦ Mutual Spark!", description: "You both said yes.", tone: "spark" });
      return;
    }
    toast({ title: "♥ Said Yes", description: "Waiting for their response…", tone: "spark" });
    if (roomRef.current) {
      void roomRef.current.send({
        type: "broadcast",
        event: "anon",
        payload: { type: "keep_yes", from: guestId },
      });
    }
  }

  function handleOfferClear() {
    if (youClear && themClear) return;
    setYouClear(true);
    if (pair?.isBotFallback) {
      playChime("spark");
      setVeilOfferLeft(7);
      window.setTimeout(() => {
        setThemClear(true);
        setVeilOfferLeft(0);
        playChime("match");
        toast({ title: "✦ Veil lifted!", description: "Both feeds are now clear.", tone: "spark" });
      }, 900);
      return;
    }

    if (themClear) {
      setVeilOfferLeft(0);
      playChime("match");
      toast({ title: "✦ Veil lifted!", description: "Both feeds are now clear.", tone: "spark" });
    } else {
      setVeilOfferLeft(7);
      playChime("spark");
      toast({ title: "Veil peel offered (7s)", description: "Waiting for them to peel from their side…", tone: "info", durationMs: 4500 });
    }

    if (roomRef.current) {
      void roomRef.current.send({
        type: "broadcast",
        event: "anon",
        payload: { type: "offer_clear", from: guestId },
      });
    }
  }

  return (
    <section className="instant-page instant-window-shell" aria-labelledby="instant-title">
      <header className="instant-window-bar">
        <Link href="/" className="instant-window-brand" aria-label="SamePage home">
          <Image src="/brand/same-page-mark.svg" width={28} height={28} alt="" priority />
          <span className="instant-window-name">SamePage</span>
          <span className="instant-window-tag">INSTANT</span>
        </Link>

        <div className="instant-window-right">
          <span className="status-pill" data-tone="rose">
            <span className="status-pill-dot" aria-hidden="true" />
            {myAlias}
          </span>
          <span className="status-pill instant-live-pill">
            <span className="status-pill-dot" aria-hidden="true" />
            {trustScore}✦ · {onlineCount} live
          </span>
          <Link href="/" className="instant-exit-btn" onClick={disconnectRoom}>
            Exit &times;
          </Link>
        </div>
      </header>

      {phase === "lobby" ? (
        <div className="instant-head instant-head-compact">
          <div>
            <h1 id="instant-title">Instant stranger chat</h1>
            <p className="lede">
              Zero signup. Pair by shared interests with text or veiled video, 1-tap Next stranger, and optional mutual reveal.
            </p>
          </div>
        </div>
      ) : null}

      <AnimatePresence mode="wait">
        {phase === "lobby" ? (
          <motion.div
            key="lobby"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            className="instant-lobby instant-lobby-v2 panel"
          >
            {/* Step 1: Simple 3-way Mode Picker */}
            <div className="instant-section-block">
              <div className="instant-section-label">
                <span className="meta">1 · CHOOSE MODE</span>
              </div>
              <div className="instant-mode-grid" role="radiogroup" aria-label="Chat mode">
                <button
                  type="button"
                  role="radio"
                  aria-checked={chatMode === "text"}
                  className={`instant-mode-card ${chatMode === "text" ? "is-active" : ""}`}
                  onClick={() => setChatMode("text")}
                >
                  <span className="instant-mode-icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5Z" />
                    </svg>
                  </span>
                  <strong>Text only</strong>
                  <small>Fast anonymous chat</small>
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={chatMode === "veiled"}
                  className={`instant-mode-card ${chatMode === "veiled" ? "is-active" : ""}`}
                  onClick={() => setChatMode("veiled")}
                >
                  <div className="instant-mode-top">
                    <span className="instant-mode-icon" aria-hidden="true">
                      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2">
                        <circle cx="12" cy="12" r="8" />
                        <path d="M12 4a8 8 0 0 0 0 16Z" fill="currentColor" stroke="none" />
                      </svg>
                    </span>
                    <span className="instant-mode-pill">POPULAR</span>
                  </div>
                  <strong>Veiled video</strong>
                  <small>Blurred until mutual yes</small>
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={chatMode === "video"}
                  className={`instant-mode-card ${chatMode === "video" ? "is-active" : ""}`}
                  onClick={() => setChatMode("video")}
                >
                  <span className="instant-mode-icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2">
                      <rect x="3" y="6" width="13" height="12" rx="2.5" />
                      <path d="m16 10 5-3v10l-5-3v-4Z" />
                    </svg>
                  </span>
                  <strong>Normal video</strong>
                  <small>Clear camera right away</small>
                </button>
              </div>
            </div>

            {/* Step 2: Interest Tags */}
            <div className="instant-section-block">
              <div className="instant-section-label">
                <span className="meta">2 · SHARED TOPICS ({selectedInterests.length}/6)</span>
                <div className="instant-topic-utils">
                  <button
                    type="button"
                    className="instant-util-btn"
                    onClick={() => {
                      const pool = [...interestOptions].sort(() => Math.random() - 0.5);
                      setSelectedInterests(pool.slice(0, 3));
                    }}
                  >
                    Surprise me
                  </button>
                  {selectedInterests.length > 0 ? (
                    <button
                      type="button"
                      className="instant-util-btn"
                      onClick={() => setSelectedInterests([])}
                    >
                      Clear
                    </button>
                  ) : null}
                </div>
              </div>

              <div className="chips instant-chips-v2" role="group" aria-label="Common interests">
                {interestOptions.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    className="chip"
                    aria-pressed={selectedInterests.includes(tag)}
                    onClick={() => toggleTag(tag)}
                  >
                    {tag}
                  </button>
                ))}
                {selectedInterests
                  .filter((t) => !(interestOptions as readonly string[]).includes(t))
                  .map((custom) => (
                    <button
                      key={custom}
                      type="button"
                      className="chip chip-on"
                      aria-pressed="true"
                      onClick={() => toggleTag(custom)}
                    >
                      {custom} ×
                    </button>
                  ))}
              </div>

              <form className="instant-topic-form" onSubmit={addCustomTag}>
                <input
                  type="text"
                  maxLength={28}
                  value={customTag}
                  onChange={(e) => setCustomTag(e.target.value)}
                  placeholder="Add your own topic (e.g. Indie films, Late-night coding)…"
                  aria-label="Add custom interest tag"
                />
                <button type="submit" className="btn-ghost" disabled={!customTag.trim()}>
                  Add
                </button>
              </form>
            </div>

            <div className="instant-lobby-cta">
              <button
                type="button"
                className="btn instant-start-btn"
                onClick={() => setPhase("searching")}
              >
                {chatMode === "text"
                  ? "Start text chat →"
                  : chatMode === "veiled"
                    ? "Start veiled video →"
                    : "Start video call →"}
              </button>
              <Link href="/onboarding" className="btn-ghost">
                Build your profile
              </Link>
            </div>
          </motion.div>
        ) : phase === "searching" ? (
          <motion.div
            key="searching"
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            className="instant-searching panel"
          >
            <div className="instant-pulse-orb" aria-hidden="true" />
            <h2>Looking for a stranger…</h2>
            <p className="quiet">
              Matching on{" "}
              {selectedInterests.length > 0 ? selectedInterests.join(", ") : "any topic"}…
            </p>
            <div className="actions">
              {showBotOption ? (
                <button type="button" className="btn" onClick={enterBotFallback}>
                  Practice with AI stranger while waiting &rarr;
                </button>
              ) : null}
              <button
                type="button"
                className="btn-ghost"
                onClick={() => setPhase("lobby")}
              >
                Cancel
              </button>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="room"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className={
              videoMode
                ? chatOpen
                  ? "omegle-split-layout"
                  : "instant-video-duo-layout"
                : "instant-room-wrap"
            }
          >
            {videoMode && pair ? (
              <div className={chatOpen ? "omegle-video-col" : "instant-video-duo-col"}>
                <div className="instant-video-stage-wrap">
                  {pair.isBotFallback ? (
                    <VideoStage
                      layout={chatOpen ? "omegle-stack" : "grid"}
                      mutualClear={isNormalVideo || (youClear && themClear)}
                      messageCount={messages.filter((m) => m.from !== "system").length}
                      roomId={null}
                      strangerAlias={pair.partnerAlias}
                      typing={partnerTyping}
                    />
                  ) : (
                    <LiveKitVeiledStage
                      roomName={`sp-instant-${pair.roomId}`}
                      identity={guestId}
                      displayName={myAlias}
                      partnerAlias={pair.partnerAlias}
                      blurPx={Math.max(4, 18 - messages.filter((m) => m.from !== "system").length * 2)}
                      unveiled={isNormalVideo || (youClear && themClear)}
                      onPartnerDisconnected={handlePartnerLeft}
                    />
                  )}

                  {phase === "ended" ? (
                    <div className="instant-ended-overlay" role="status">
                      <span className="meta">STRANGER SKIPPED</span>
                      <h3>{pair.partnerAlias} left the room</h3>
                      <p className="quiet">Ready to meet someone new on your wavelength?</p>
                      <button type="button" className="btn" onClick={handleNextStranger}>
                        Look for a new stranger &rarr;
                      </button>
                    </div>
                  ) : null}
                </div>

                {!chatOpen && !isNormalVideo && phase === "connected" && themClear && !youClear && veilOfferLeft > 0 ? (
                  <div className="instant-veil-offer-banner" role="status">
                    <span>✦ <strong>{pair.partnerAlias}</strong> peeled the veil!</span>
                    <button type="button" className="btn instant-veil-accept-btn" onClick={handleOfferClear}>
                      ✦ Peel veil too ({veilOfferLeft}s)
                    </button>
                  </div>
                ) : null}

                {!chatOpen ? (
                  <div className="instant-video-dock-bar">
                    <button
                      type="button"
                      className={
                        phase === "ended"
                          ? "btn instant-duo-new"
                          : `omegle-stop-btn instant-duo-stop ${confirmNext ? "is-confirm" : ""}`
                      }
                      onClick={handleNextStranger}
                    >
                      <span>{phase === "ended" ? "New stranger →" : confirmNext ? "Confirm skip?" : "Next stranger"}</span>
                    </button>
                    {!isNormalVideo && phase === "connected" ? (
                      <button
                        type="button"
                        className={`chip ${youClear || themClear ? "chip-on" : ""}`}
                        onClick={handleOfferClear}
                        disabled={youClear}
                      >
                        {youClear && themClear
                          ? "✦ Veil lifted"
                          : themClear && !youClear && veilOfferLeft > 0
                            ? `✦ Peel veil too (${veilOfferLeft}s)`
                            : youClear
                              ? `Waiting (${veilOfferLeft}s)…`
                              : "✦ Peel veil"}
                      </button>
                    ) : null}
                    {phase === "connected" ? (
                      <button
                        type="button"
                        className="instant-chat-fab"
                        aria-label={unreadCount > 0 ? `Open chat (${unreadCount} unread)` : "Open chat"}
                        onClick={() => {
                          setChatOpen(true);
                          setSeenPartnerCount(partnerMsgCount);
                        }}
                      >
                        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                          <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5Z" />
                        </svg>
                        <span>Chat</span>
                        {unreadCount > 0 ? <span className="instant-chat-badge">{unreadCount}</span> : null}
                      </button>
                    ) : null}
                  </div>
                ) : null}
              </div>
            ) : null}

            <AnimatePresence initial={false}>
              {(!videoMode || chatOpen) ? (
              <motion.div
                key="instant-chat-panel"
                className="instant-chat-box omegle-chat-col panel"
                initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReducedMotion ? undefined : { opacity: 0, y: 8 }}
                transition={{ duration: prefersReducedMotion ? 0 : 0.2, ease: [0.22, 1, 0.36, 1] }}
              >
                <div className="instant-chat-bar">
                  <div className="instant-chat-head-row">
                    <div className="instant-peer-info">
                      <span className="status-pill" data-tone={phase === "connected" ? "rose" : undefined}>
                        <span className="status-pill-dot" aria-hidden="true" />
                        {phase === "connected" ? `Connected: ${pair?.partnerAlias}` : "Disconnected"}
                      </span>
                      {pair && pair.sharedInterests.length > 0 ? (
                        <span className="meta">
                          Both like: {pair.sharedInterests.join(", ")}
                        </span>
                      ) : null}
                    </div>
                    {videoMode ? (
                      <button
                        type="button"
                        className="instant-chat-minimize-btn"
                        aria-label="Minimize chat to side-by-side video"
                        title="Minimize chat"
                        onClick={() => {
                          setSeenPartnerCount(partnerMsgCount);
                          setChatOpen(false);
                        }}
                      >
                        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.1" aria-hidden="true">
                          <path d="M4 14h6v6M20 10h-6V4M14 10l7-7M10 14l-7 7" />
                        </svg>
                        <span>Minimize</span>
                      </button>
                    ) : null}
                  </div>

                <div className="instant-bar-actions">
                  {videoMode && !isNormalVideo && phase === "connected" ? (
                    <button
                      type="button"
                      className={`chip ${youClear || themClear ? "chip-on" : ""}`}
                      onClick={handleOfferClear}
                      disabled={youClear}
                    >
                      {youClear && themClear
                        ? "✦ Veil lifted"
                        : themClear && !youClear && veilOfferLeft > 0
                          ? `✦ Peel veil too (${veilOfferLeft}s)`
                          : youClear
                            ? `Waiting (${veilOfferLeft}s)…`
                            : "✦ Peel veil"}
                    </button>
                  ) : null}
                  {phase === "connected" ? (
                    <button
                      type="button"
                      className={`chip ${youKeep ? "chip-on" : ""}`}
                      onClick={handleKeepMatch}
                      disabled={youKeep}
                    >
                      {youKeep ? "✓ Said Yes" : "♥ Keep match"}
                    </button>
                  ) : null}
                  <button
                    type="button"
                    className="chip"
                    onClick={() => setDraft(prompts[Math.floor(Math.random() * prompts.length)])}
                  >
                    ⚡ Icebreaker
                  </button>
                  <RoomMiniGame
                    disabled={phase !== "connected"}
                    onSendMove={(move) => void sendTextDirect(move)}
                  />
                </div>
              </div>

              {!isNormalVideo && phase === "connected" && themClear && !youClear && veilOfferLeft > 0 ? (
                <div className="instant-veil-offer-banner" role="status">
                  <span>✦ <strong>{pair?.partnerAlias}</strong> peeled the veil!</span>
                  <button type="button" className="btn instant-veil-accept-btn" onClick={handleOfferClear}>
                    ✦ Peel veil too ({veilOfferLeft}s)
                  </button>
                </div>
              ) : null}

              {phase === "ended" ? (
                <div className="instant-ended-banner" role="status">
                  <div>
                    <strong>{pair?.partnerAlias ?? "Stranger"} skipped this chat</strong>
                    <p className="quiet">Ready to match with someone new?</p>
                  </div>
                  <button type="button" className="btn" onClick={handleNextStranger}>
                    Look for a new stranger &rarr;
                  </button>
                </div>
              ) : null}

              {youKeep && themKeep ? (
                <div className="instant-mutual-banner" role="status">
                  <div>
                    <strong>Mutual Spark ✦</strong>
                    <p className="quiet">
                      You both clicked Yes! Sign in to save this connection and reveal profiles.
                    </p>
                  </div>
                  <Link href="/auth?next=/matches" className="btn">
                    Save match &amp; reveal &rarr;
                  </Link>
                </div>
              ) : null}

              <div ref={transcriptRef} className="instant-transcript omegle-transcript" aria-live="polite">
                {messages.map((m) => (
                  <div
                    key={m.id}
                    className={`instant-msg is-${m.from}`}
                  >
                    {m.from !== "system" ? (
                      <small>{m.from === "you" ? "You" : pair?.partnerAlias}</small>
                    ) : null}
                    <p>{m.text}</p>
                  </div>
                ))}
                {partnerTyping ? (
                  <p className="meta">{pair?.partnerAlias} is typing…</p>
                ) : null}
              </div>

              {guardrailError ? (
                <p className="error" role="alert">
                  {guardrailError}
                </p>
              ) : null}

              {/* Classic Omegle Bottom Bar: [Stop/Esc] [Input] [Send] */}
              <form className="omegle-composer-bar" onSubmit={(e) => void sendMessage(e)}>
                <button
                  type="button"
                  className={`omegle-stop-btn ${confirmNext ? "is-confirm" : ""}`}
                  onClick={handleNextStranger}
                >
                  <span>{phase === "ended" ? "New" : confirmNext ? "Really?" : "Stop"}</span>
                  <small>Esc</small>
                </button>
                <input
                  type="text"
                  value={draft}
                  onChange={(e) => handleDraftChange(e.target.value)}
                  disabled={phase !== "connected"}
                  placeholder={
                    phase === "connected"
                      ? "Type your message… (Enter to send)"
                      : "Disconnected — click New to find another stranger"
                  }
                  maxLength={500}
                />
                <button
                  type="submit"
                  className="omegle-send-btn"
                  disabled={phase !== "connected" || !draft.trim()}
                >
                  <span>Send</span>
                  <small>Enter</small>
                </button>
              </form>
            </motion.div>
            ) : null}
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
