"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient as createSupabaseClient } from "@/lib/supabase/client";
import { useStore } from "@/lib/store";

type Msg = { id: string; sender_id: string; body: string; created_at: string };

export function GroupRoomScreen({ id }: { id: string }) {
  const { sessionUserId } = useStore();
  const [messages, setMessages] = useState<Msg[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [name, setName] = useState("Group room");
  const [text, setText] = useState("");

  useEffect(() => {
    const supabase = createSupabaseClient(); if (!supabase) return;
    void supabase.from("group_rooms").select("name").eq("id", id).maybeSingle().then(({ data }) => { if (data?.name) setName(data.name); });
    void supabase.from("group_room_messages").select("id,sender_id,body,created_at").eq("room_id", id).order("created_at", { ascending: true }).limit(200).then(({ data, error }) => {
      if (error) setErr(error.message); else setMessages((data as Msg[]) ?? []);
    });
    const channel = supabase.channel(`group:${id}`).on("postgres_changes", { event: "INSERT", schema: "public", table: "group_room_messages", filter: `room_id=eq.${id}` }, (payload) => {
      const m = payload.new as Msg; setMessages((cur) => cur.some(x=>x.id===m.id)?cur:[...cur, m]);
    }).subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [id]);

  async function join() {
    const supabase = createSupabaseClient(); if (!supabase) return;
    const { error } = await supabase.rpc("join_group_room", { p_room: id });
    if (error) setErr(error.message); else setErr(null);
  }
  async function send(e: React.FormEvent) {
    e.preventDefault();
    const supabase = createSupabaseClient(); if (!supabase) return;
    const body = text.trim(); if (!body) return;
    setText("");
    const { error } = await supabase.rpc("send_group_room_message", { p_room: id, p_body: body });
    if (error) setErr(error.message);
  }

  return (
    <section className="site-page">
      <div className="site-page-head">
        <span className="meta">GROUP ROOM</span>
        <h1>{name}</h1>
        <p className="lede">Signed-in, moderated, saved. Contact details are blocked.</p>
      </div>

      {err ? <p className="site-error" role="alert">{err}</p> : null}

      <div className="site-page-actions">
        <button className="btn" type="button" onClick={()=>void join()}>Join room</button>
        <Link className="btn-ghost" href="/groups">All rooms</Link>
      </div>

      <div className="site-card messages" aria-label="Group messages">
        {messages.length === 0 ? <p className="site-muted">No messages yet. Join the room and start the conversation.</p> : null}
        {messages.map((m) => (
          <div key={m.id} className={`bubble-row ${m.sender_id === sessionUserId ? "mine" : "theirs"}`}>
            <span className="bubble-sender">{m.sender_id === sessionUserId ? "You" : "Member"}</span>
            <div className={`bubble ${m.sender_id === sessionUserId ? "bubble-mine" : "bubble-theirs"}`}><p>{m.body}</p></div>
          </div>
        ))}
      </div>

      <form className="site-card stack" onSubmit={send}>
        <label className="field">
          <span>Message</span>
          <input value={text} onChange={(e)=>setText(e.target.value)} placeholder="Write a message..." />
        </label>
        <div className="site-page-actions">
          <button className="btn" type="submit">Send</button>
        </div>
      </form>
    </section>
  );
}
