"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { detectContactDetail, sanitizePlainText } from "@/lib/safety";
import { playChime } from "@/lib/sound";
import { createClient as createSupabaseClient } from "@/lib/supabase/client";
import { useToast } from "@/website/components/toast";
import { useStore } from "@/lib/store";

type Msg = { id: string; sender_id: string; body: string; created_at: string };
type ShardInfo = { shard_index: number; member_count: number; user_limit: number; room_quantity: number };

export function GroupRoomScreen({ id }: { id: string }) {
  const { toast } = useToast();
  const { sessionUserId } = useStore();
  const [messages, setMessages] = useState<Msg[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [name, setName] = useState("Group room");
  const [text, setText] = useState("");
  const [joined, setJoined] = useState(false);
  const [joining, setJoining] = useState(false);
  const [sending, setSending] = useState(false);
  const [shard, setShard] = useState<ShardInfo | null>(null);
  const transcriptRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!transcriptRef.current) return;
    transcriptRef.current.scrollTop = transcriptRef.current.scrollHeight;
  }, [messages.length]);

  useEffect(() => {
    const supabase = createSupabaseClient();
    if (!supabase) return;
    void supabase
      .from("group_rooms")
      .select("name,user_limit,room_quantity")
      .eq("id", id)
      .maybeSingle()
      .then(({ data }) => {
        if (data?.name) setName(data.name);
      });

    void supabase
      .from("group_room_messages")
      .select("id,sender_id,body,created_at")
      .eq("room_id", id)
      .order("created_at", { ascending: true })
      .limit(200)
      .then(({ data, error }) => {
        if (error) setErr(error.message);
        else setMessages((data as Msg[]) ?? []);
      });

    const channel = supabase
      .channel(`group:${id}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "group_room_messages", filter: `room_id=eq.${id}` },
        (payload) => {
          const m = payload.new as Msg;
          setMessages((cur) => (cur.some((x) => x.id === m.id) ? cur : [...cur, m]));
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [id]);

  async function join() {
    const supabase = createSupabaseClient();
    if (!supabase || joining) return;
    setJoining(true);
    setErr(null);

    // Prefer atomic sharded join RPC; fall back cleanly if migration isn't present.
    const sharded = await supabase.rpc("join_group_room_sharded", { p_room_id: id });
    if (!sharded.error && sharded.data) {
      const info = sharded.data as ShardInfo;
      setShard(info);
      setJoined(true);
      setJoining(false);
      playChime("spark");
      toast({
        title: `Joined ${name}`,
        description: `Shard #${info.shard_index} · ${info.member_count}/${info.user_limit} inside`,
        tone: "success",
      });
      return;
    }

    const { error } = await supabase.rpc("join_group_room", { p_room: id });
    setJoining(false);
    if (error) {
      setErr(error.message);
      toast({ title: "Could not join room", description: error.message, tone: "error" });
      return;
    }
    setJoined(true);
    playChime("spark");
    toast({ title: `Joined ${name}`, tone: "success" });
  }

  async function send(e: FormEvent) {
    e.preventDefault();
    const supabase = createSupabaseClient();
    if (!supabase || sending) return;
    const body = sanitizePlainText(text, 400);
    if (!body) return;

    const blocked = detectContactDetail(body);
    if (blocked) {
      setErr(blocked);
      toast({ title: "Blocked by privacy veil", description: blocked, tone: "error" });
      return;
    }

    setSending(true);
    setErr(null);
    setText("");
    const { error } = await supabase.rpc("send_group_room_message", { p_room: id, p_body: body });
    setSending(false);
    if (error) {
      setErr(error.message);
      setText(body);
    } else {
      playChime("message");
    }
  }

  return (
    <section className="grp-room-page" aria-labelledby="group-room-title">
      <div className="grp-room-top">
        <Link className="btn-ghost" href="/groups">&larr; All group rooms</Link>
        <div className="grp-room-badges">
          {shard ? (
            <span className="status-pill" data-tone="rose">
              <span className="status-pill-dot" aria-hidden="true" />
              Shard #{shard.shard_index} · {shard.member_count}/{shard.user_limit} seats
            </span>
          ) : joined ? (
            <span className="status-pill" data-tone="rose">
              <span className="status-pill-dot" aria-hidden="true" />
              Seated
            </span>
          ) : null}
          <span className="status-pill">Contact guard active</span>
        </div>
      </div>

      <div className="instant-chat-box grp-room-box panel">
        <div className="instant-chat-bar">
          <div>
            <span className="meta">GROUP ROOM</span>
            <h1 id="group-room-title" className="grp-room-title">{name}</h1>
          </div>
          {!joined ? (
            <button className="btn" type="button" disabled={joining} onClick={() => void join()}>
              {joining ? "Seating you…" : "Join room"}
            </button>
          ) : null}
        </div>

        <div ref={transcriptRef} className="instant-transcript grp-transcript" aria-label="Group messages" aria-live="polite">
          {messages.length === 0 ? (
            <div className="instant-msg is-system">
              No messages yet. {joined ? "Say hello to start the room." : "Click Join room above to take a seat."}
            </div>
          ) : null}
          <AnimatePresence initial={false}>
            {messages.map((m) => {
              const mine = m.sender_id === sessionUserId;
              return (
                <motion.div
                  key={m.id}
                  className={`instant-msg ${mine ? "is-you" : "is-them"}`}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.18 }}
                >
                  <small>{mine ? "You" : "Member"}</small>
                  <span>{m.body}</span>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>

        {err ? <p className="field-error" role="alert">{err}</p> : null}

        <form className="instant-composer" onSubmit={send}>
          <input
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              if (err) setErr(null);
            }}
            placeholder={joined ? `Message ${name}…` : "Join the room first to send a message…"}
            maxLength={400}
            aria-label="Group message"
          />
          <button className="btn" type="submit" disabled={!text.trim() || sending}>
            {sending ? "Sending…" : "Send"}
          </button>
        </form>
      </div>
    </section>
  );
}
