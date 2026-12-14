"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient as createSupabaseClient } from "@/lib/supabase/client";

type GroupRoom = { id: string; name: string; user_limit: number; is_active: boolean; theme_id: string | null };
type Theme = { id: string; name: string; tagline?: string | null; icon?: string | null; accent_color?: string | null; accent_soft?: string | null };

export function GroupRoomsScreen() {
  const [rooms, setRooms] = useState<GroupRoom[]>([]);
  const [themes, setThemes] = useState<Record<string, Theme>>({});
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    const supabase = createSupabaseClient(); if (!supabase) return;
    void (async () => {
      const [rRes, tRes] = await Promise.all([
        supabase.from("group_rooms").select("id,name,user_limit,is_active,theme_id").eq("is_active", true).order("created_at", { ascending: false }),
        supabase.from("room_themes").select("id,name,tagline,icon,accent_color,accent_soft").eq("kind", "group").eq("is_active", true),
      ]);
      if (rRes.error) { setError(rRes.error.message); return; }
      setRooms((rRes.data as GroupRoom[]) ?? []);
      const map: Record<string, Theme> = {};
      for (const t of (tRes.data as Theme[] | null) ?? []) map[t.id] = t;
      setThemes(map);
    })();
  }, []);

  return (
    <section className="site-page">
      <div className="site-page-head">
        <span className="meta">GROUP ROOMS</span>
        <h1>Join a group room</h1>
        <p className="lede">Signed-in, moderated, saved group rooms. Separate from Instant Chat.</p>
      </div>

      {error ? <p className="site-error" role="alert">{error}</p> : null}

      <div className="site-card">
        {rooms.length === 0 ? (
          <p className="site-muted">No active group rooms yet. An admin can create one from the admin panel.</p>
        ) : (
          <ul className="site-list">
            {rooms.map((r) => {
              const t = r.theme_id ? themes[r.theme_id] : null;
              const accent = t?.accent_color || "#e7b56f";
              const soft = t?.accent_soft || "#8fd3d8";
              return (
                <li key={r.id} className="site-list-row theme-room-row" style={{ ["--t-accent" as string]: accent, ["--t-soft" as string]: soft }}>
                  <div className="theme-room-main">
                    <span className="theme-room-icon" aria-hidden="true">{t?.icon || "✦"}</span>
                    <div>
                      <span className="site-list-title">{r.name}</span>
                      <span className="site-list-meta">{t?.name ? `${t.name} · ` : ""}Up to {r.user_limit} people{t?.tagline ? ` · ${t.tagline}` : ""}</span>
                    </div>
                  </div>
                  <Link className="btn-ghost" href={`/groups/${r.id}`}>Open room</Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="site-page-actions">
        <Link className="btn-ghost" href="/">Back home</Link>
      </div>
    </section>
  );
}
