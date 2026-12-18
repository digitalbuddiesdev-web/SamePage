"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { getCuratedRoom } from "@/lib/rooms";
import { createClient as createSupabaseClient } from "@/lib/supabase/client";

type GroupRoom = {
  id: string;
  slug?: string | null;
  name: string;
  user_limit: number;
  room_quantity?: number | null;
  icon_url?: string | null;
  is_active: boolean;
  theme_id: string | null;
};

type Theme = {
  id: string;
  name: string;
  tagline?: string | null;
  icon?: string | null;
  icon_url?: string | null;
  accent_color?: string | null;
  accent_soft?: string | null;
};

export function GroupRoomsScreen() {
  const [rooms, setRooms] = useState<GroupRoom[]>([]);
  const [themes, setThemes] = useState<Record<string, Theme>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const supabase = createSupabaseClient();
    if (!supabase) {
      setLoading(false);
      return;
    }
    let active = true;
    void (async () => {
      let rRes = await supabase
        .from("group_rooms")
        .select("id,slug,name,user_limit,room_quantity,icon_url,is_active,theme_id")
        .eq("is_active", true)
        .order("created_at", { ascending: false });

      if (rRes.error) {
        rRes = (await supabase
          .from("group_rooms")
          .select("id,name,user_limit,is_active,theme_id")
          .eq("is_active", true)
          .order("created_at", { ascending: false })) as typeof rRes;
      }

      let tRes = await supabase
        .from("room_themes")
        .select("id,name,tagline,icon,icon_url,accent_color,accent_soft")
        .eq("kind", "group")
        .eq("is_active", true);

      if (tRes.error) {
        tRes = (await supabase
          .from("room_themes")
          .select("id,name,tagline,icon,accent_color,accent_soft")
          .eq("kind", "group")
          .eq("is_active", true)) as typeof tRes;
      }

      if (!active) return;
      setLoading(false);
      if (rRes.error) {
        setError(rRes.error.message);
        return;
      }
      setRooms((rRes.data as GroupRoom[]) ?? []);
      const map: Record<string, Theme> = {};
      for (const t of (tRes.data as Theme[] | null) ?? []) map[t.id] = t;
      setThemes(map);
    })();
    return () => {
      active = false;
    };
  }, []);

  return (
    <section className="grp-page" aria-labelledby="groups-title">
      <header className="grp-hero panel">
        <div className="grp-hero-copy">
          <span className="meta">SHARDED GROUP LOUNGES</span>
          <h1 id="groups-title">Join a live group room</h1>
          <p className="lede">
            Signed-in, moderated rooms split automatically into lightweight shards so every conversation stays fast—never crowded.
          </p>
        </div>
        <div className="grp-hero-actions">
          <Link className="btn-ghost" href="/instant">Instant chat (no login)</Link>
          <Link className="btn-ghost" href="/">Back home</Link>
        </div>
      </header>

      {error ? <p className="field-error" role="alert">{error}</p> : null}

      {loading ? (
        <div className="grp-grid" aria-label="Loading group rooms">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="grp-card panel grp-skeleton" aria-hidden="true" />
          ))}
        </div>
      ) : rooms.length === 0 ? (
        <div className="grp-empty panel">
          <h2>No active group rooms right now</h2>
          <p className="quiet">An admin can activate or sync curated rooms anytime, or you can jump into Instant Chat.</p>
          <div className="actions">
            <Link className="btn" href="/instant">Open Instant chat &rarr;</Link>
            <Link className="btn-ghost" href="/">Back home</Link>
          </div>
        </div>
      ) : (
        <div className="grp-grid">
          {rooms.map((r, idx) => {
            const t = r.theme_id ? themes[r.theme_id] : null;
            const accent = t?.accent_color || "#727fff";
            const soft = t?.accent_soft || "#ff7fc4";
            const iconImg = r.icon_url || t?.icon_url || null;
            const qty = Math.max(1, r.room_quantity ?? 1);
            const totalSeats = qty * r.user_limit;
            const curated = r.slug ? getCuratedRoom(r.slug) : undefined;

            return (
              <motion.article
                key={r.id}
                className="grp-card panel"
                style={{ ["--grp-accent" as string]: accent, ["--grp-soft" as string]: soft }}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.04, duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              >
                <div className="grp-card-top">
                  <div className="grp-icon-box" aria-hidden="true">
                    {iconImg ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={iconImg} alt="" />
                    ) : (
                      <span>{t?.icon || "✦"}</span>
                    )}
                  </div>
                  <div className="grp-card-titles">
                    <span className="grp-eyebrow">{t?.name || "GROUP ROOM"}</span>
                    <h2>{r.name}</h2>
                  </div>
                  <span className="grp-cap-pill">
                    {qty > 1 ? `${qty} × ${r.user_limit} = ${totalSeats}` : `${r.user_limit} seats`}
                  </span>
                </div>

                <p className="quiet grp-tagline">
                  {t?.tagline || "Moderated, contact-protected conversation with people on the same wavelength."}
                </p>

                <div className="grp-card-foot">
                  <Link className="btn grp-join-btn" href={`/groups/${r.id}`}>
                    Join live room &rarr;
                  </Link>
                  {curated ? (
                    <Link className="btn-ghost" href={`/rooms/${curated.slug}`}>
                      Preview vibe
                    </Link>
                  ) : null}
                </div>
              </motion.article>
            );
          })}
        </div>
      )}
    </section>
  );
}
