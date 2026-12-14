"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient as createSupabaseClient } from "@/lib/supabase/client";
import { useStore } from "@/lib/store";
import { AdminSelect } from "@/admin/admin-select";
import { CURATED_ROOMS } from "@/lib/rooms";

type ThemeKind = "group" | "blind_date_1to1";
type Theme = { id: string; slug?: string | null; name: string; kind: ThemeKind; user_limit: number; is_active: boolean; tagline?: string | null; icon?: string | null; accent_color?: string | null; accent_soft?: string | null };
type GroupRoom = { id: string; slug?: string | null; name: string; theme_id: string | null; user_limit: number; room_quantity?: number | null; is_active: boolean };
type AdminUser = { id: string; email: string | null; name: string | null; created_at?: string | null; room_banned_until: string | null; is_admin: boolean };
type ModReport = { id: string; reason: string; note?: string | null; phase?: string | null; created_at?: string | null; room_id?: string | null };
type Notice = { kind: "ok" | "err"; text: string };
type Tab = "overview" | "themes" | "rooms" | "moderation" | "users";
type UserFilter = "all" | "admins" | "users" | "banned";

const LIMIT_MIN = 2;
const LIMIT_MAX = 500;
const THEME_PRESETS = [
  { label: "Rose / Indigo", accent: "#ff7fc4", soft: "#727fff", icon: "◐" },
  { label: "Midnight Vinyl", accent: "#727fff", soft: "#9d8cff", icon: "♪" },
  { label: "Amber / Chai", accent: "#f5b864", soft: "#c98562", icon: "♨" },
  { label: "Mint / Prism", accent: "#7be6d8", soft: "#727fff", icon: "△" },
];

function clampLimit(value: number) { return !Number.isFinite(value) ? LIMIT_MIN : Math.min(LIMIT_MAX, Math.max(LIMIT_MIN, Math.round(value))); }
function slugify(value: string) { return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, ""); }
function kindLabel(kind: ThemeKind) { return kind === "group" ? "Group" : "1:1 blind date"; }
function errMsg(e: unknown) { return e instanceof Error ? e.message : typeof e === "object" && e && "message" in e ? String((e as { message: unknown }).message) : "Something went wrong."; }
function isMissingColumn(err: unknown) { const m = errMsg(err).toLowerCase(); return (m.includes("column") || m.includes("relation")) && (m.includes("does not exist") || m.includes("schema cache")); }
function bannedLabel(until: string | null) { if (!until) return "Active"; const t = Date.parse(until); return Number.isFinite(t) && t > Date.now() ? `Banned until ${new Date(t).toLocaleDateString()}` : "Active"; }

const KIND_OPTIONS: { value: ThemeKind; label: string }[] = [
  { value: "group", label: "Group room" },
  { value: "blind_date_1to1", label: "1:1 blind date" },
];
const FILTER_OPTIONS: { value: "all" | ThemeKind; label: string }[] = [
  { value: "all", label: "All types" },
  { value: "group", label: "Group" },
  { value: "blind_date_1to1", label: "1:1 blind date" },
];

export function AdminScreen() {
  const router = useRouter();
  const { sessionEmail, sessionUserId } = useStore();
  const [tab, setTab] = useState<Tab>("overview");
  const [themes, setThemes] = useState<Theme[]>([]);
  const [groups, setGroups] = useState<GroupRoom[]>([]);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [reports, setReports] = useState<ModReport[]>([]);
  const [reportsUnavailable, setReportsUnavailable] = useState(false);
  const [shardingReady, setShardingReady] = useState(true);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [kindFilter, setKindFilter] = useState<"all" | ThemeKind>("all");
  const [userQuery, setUserQuery] = useState("");
  const [userFilter, setUserFilter] = useState<UserFilter>("all");
  const [reportQuery, setReportQuery] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // theme form
  const [name, setName] = useState("");
  const [kind, setKind] = useState<ThemeKind>("group");
  const [limit, setLimit] = useState(20);
  const [tagline, setTagline] = useState("");
  const [icon, setIcon] = useState("◐");
  const [accent, setAccent] = useState("#ff7fc4");
  const [accentSoft, setAccentSoft] = useState("#727fff");

  // room form
  const [roomName, setRoomName] = useState("");
  const [roomThemeId, setRoomThemeId] = useState("");
  const [roomLimit, setRoomLimit] = useState(20);
  const [roomQuantity, setRoomQuantity] = useState(5);

  function note(next: Notice) { setNotice(next); }

  const load = useCallback(async (showRefreshing = false) => {
    const supabase = createSupabaseClient();
    if (!supabase) { setLoading(false); setNotice({ kind: "err", text: "Supabase is not configured for this environment." }); return; }
    if (showRefreshing) setRefreshing(true); else setLoading(true);

    const themeSel = "id,slug,name,kind,user_limit,is_active,tagline,icon,accent_color,accent_soft";
    let tRes = await supabase.from("room_themes").select(themeSel).order("created_at", { ascending: false });
    if (tRes.error && isMissingColumn(tRes.error)) tRes = await supabase.from("room_themes").select("id,name,kind,user_limit,is_active").order("created_at", { ascending: false }) as typeof tRes;

    let gRes = await supabase.from("group_rooms").select("id,slug,name,theme_id,user_limit,room_quantity,is_active").order("created_at", { ascending: false });
    if (gRes.error && isMissingColumn(gRes.error)) {
      setShardingReady(false);
      gRes = await supabase.from("group_rooms").select("id,slug,name,theme_id,user_limit,is_active").order("created_at", { ascending: false }) as typeof gRes;
    } else if (!gRes.error) {
      setShardingReady(true);
    }

    let uRes = await supabase.from("profiles").select("id,email,name,created_at,room_banned_until,is_admin").order("created_at", { ascending: false }).limit(200);
    if (uRes.error && isMissingColumn(uRes.error)) uRes = await supabase.from("profiles").select("id,email,name,is_admin").order("created_at", { ascending: false }).limit(200) as typeof uRes;

    const rRes = await supabase.from("reports").select("id,reason,note,phase,created_at,room_id").order("created_at", { ascending: false }).limit(100);
    if (rRes.error) {
      setReportsUnavailable(true);
    } else {
      setReportsUnavailable(false);
      setReports((rRes.data as ModReport[]) ?? []);
    }

    setLoading(false); setRefreshing(false);
    if (tRes.error || gRes.error) { note({ kind: "err", text: errMsg(tRes.error ?? gRes.error) }); return; }

    const nextThemes = (((tRes.data as unknown as Theme[]) ?? [])).map((t) => ({ ...t, tagline: t.tagline ?? "", icon: t.icon ?? "✦", accent_color: t.accent_color ?? "#e7b56f", accent_soft: t.accent_soft ?? "#8fd3d8" }));
    const nextGroups = (((gRes.data as unknown as GroupRoom[]) ?? [])).map((g) => ({ ...g, room_quantity: Math.max(1, g.room_quantity ?? 1) }));
    setThemes(nextThemes);
    setGroups(nextGroups);
    if (!uRes.error) setUsers((((uRes.data as unknown as AdminUser[]) ?? [])).map((u) => ({ ...u, room_banned_until: u.room_banned_until ?? null, is_admin: Boolean(u.is_admin) })));
    setRoomThemeId((cur) => (cur && nextThemes.some((t) => t.id === cur && t.kind === "group")) ? cur : (nextThemes.find((t) => t.kind === "group" && t.is_active)?.id ?? nextThemes.find((t) => t.kind === "group")?.id ?? ""));
  }, []);

  useEffect(() => { void load(); }, [load]);

  const groupThemes = useMemo(() => themes.filter((t) => t.kind === "group"), [themes]);
  const filteredThemes = useMemo(() => {
    const q = query.trim().toLowerCase();
    return themes.filter((t) => (kindFilter === "all" || t.kind === kindFilter) && (!q || t.name.toLowerCase().includes(q) || kindLabel(t.kind).toLowerCase().includes(q) || (t.tagline ?? "").toLowerCase().includes(q)));
  }, [themes, query, kindFilter]);
  const roomsByTheme = useMemo(() => { const m = new Map<string, number>(); for (const r of groups) if (r.theme_id) m.set(r.theme_id, (m.get(r.theme_id) ?? 0) + 1); return m; }, [groups]);

  const filteredUsers = useMemo(() => {
    const q = userQuery.trim().toLowerCase();
    return users.filter((u) => {
      const isBanned = Boolean(u.room_banned_until && Date.parse(u.room_banned_until) > Date.now());
      if (userFilter === "admins" && !u.is_admin) return false;
      if (userFilter === "users" && u.is_admin) return false;
      if (userFilter === "banned" && !isBanned) return false;
      return !q || (u.name ?? "").toLowerCase().includes(q) || (u.email ?? "").toLowerCase().includes(q) || u.id.toLowerCase().includes(q);
    });
  }, [users, userQuery, userFilter]);

  const filteredReports = useMemo(() => {
    const q = reportQuery.trim().toLowerCase();
    return reports.filter((r) => !q || r.reason.toLowerCase().includes(q) || (r.note ?? "").toLowerCase().includes(q) || (r.phase ?? "").toLowerCase().includes(q));
  }, [reports, reportQuery]);

  const stats = useMemo(() => {
    const activeThemes = themes.filter((t) => t.is_active).length;
    const activeRooms = groups.filter((g) => g.is_active).length;
    const totalShards = groups.filter((g) => g.is_active).reduce((sum, g) => sum + Math.max(1, g.room_quantity ?? 1), 0);
    const totalSeats = groups.filter((g) => g.is_active).reduce((sum, g) => sum + g.user_limit * Math.max(1, g.room_quantity ?? 1), 0);
    const banned = users.filter((u) => { const t = u.room_banned_until ? Date.parse(u.room_banned_until) : 0; return t > Date.now(); }).length;
    const oneToOne = themes.filter((t) => t.kind === "blind_date_1to1" && t.is_active).length;
    return { total: themes.length, activeThemes, oneToOne, rooms: groups.length, activeRooms, totalShards, totalSeats, users: users.length, banned, reports: reports.length };
  }, [themes, groups, users, reports]);

  const maxRoomSeats = useMemo(() => Math.max(1, ...groups.map((g) => g.user_limit * Math.max(1, g.room_quantity ?? 1))), [groups]);

  async function signOutAdmin() { const supabase = createSupabaseClient(); if (!supabase) return; await supabase.auth.signOut(); router.replace("/admin/login"); router.refresh(); }

  async function createTheme() {
    const clean = name.trim(); if (!clean) { note({ kind: "err", text: "Theme name is required." }); return; }
    const supabase = createSupabaseClient(); if (!supabase) return;
    setBusy("create-theme");
    const base = slugify(clean) || "theme"; const slug = `${base}-${Date.now().toString().slice(-5)}`;
    const payload: Record<string, unknown> = { slug, name: clean, kind, user_limit: clampLimit(limit), is_active: true, description: tagline.trim(), tagline: tagline.trim(), icon: icon.trim() || "✦", accent_color: accent, accent_soft: accentSoft };
    let { error } = await supabase.from("room_themes").insert(payload);
    if (error && isMissingColumn(error)) ({ error } = await supabase.from("room_themes").insert({ slug, name: clean, kind, user_limit: clampLimit(limit), is_active: true, description: tagline.trim() }));
    setBusy(null);
    if (error) return note({ kind: "err", text: errMsg(error) });
    setName(""); setTagline(""); note({ kind: "ok", text: `Theme "${clean}" created.` }); await load(true);
  }

  async function saveTheme(t: Theme) {
    const supabase = createSupabaseClient(); if (!supabase) return; setBusy(`theme-${t.id}`);
    const payload: Record<string, unknown> = { user_limit: clampLimit(t.user_limit), is_active: t.is_active, name: t.name, tagline: (t.tagline ?? "").trim(), description: (t.tagline ?? "").trim(), icon: (t.icon ?? "").trim() || "✦", accent_color: t.accent_color || "#e7b56f", accent_soft: t.accent_soft || "#8fd3d8" };
    let { error } = await supabase.from("room_themes").update(payload).eq("id", t.id);
    if (error && isMissingColumn(error)) ({ error } = await supabase.from("room_themes").update({ user_limit: clampLimit(t.user_limit), is_active: t.is_active, name: t.name, description: (t.tagline ?? "").trim() }).eq("id", t.id));
    setBusy(null); if (error) return note({ kind: "err", text: errMsg(error) }); note({ kind: "ok", text: `Saved "${t.name}".` }); await load(true);
  }

  async function deleteTheme(t: Theme) {
    if (!window.confirm(`Delete theme "${t.name}"? Rooms using it will become unthemed.`)) return;
    const supabase = createSupabaseClient(); if (!supabase) return; setBusy(`del-theme-${t.id}`);
    const { error } = await supabase.from("room_themes").delete().eq("id", t.id);
    setBusy(null); if (error) return note({ kind: "err", text: errMsg(error) });
    note({ kind: "ok", text: `Deleted theme "${t.name}".` }); await load(true);
  }

  async function createGroupRoom() {
    const clean = roomName.trim(); if (!clean) { note({ kind: "err", text: "Room name is required." }); return; }
    if (!roomThemeId) { note({ kind: "err", text: "Choose a group theme for this room." }); return; }
    const supabase = createSupabaseClient(); if (!supabase) return; setBusy("create-room");
    const base = slugify(clean) || "room"; const slug = `${base}-${Date.now().toString().slice(-5)}`;
    const qty = Math.min(200, Math.max(1, Math.round(roomQuantity || 1)));
    let { error } = await supabase.from("group_rooms").insert({ theme_id: roomThemeId, name: clean, slug, user_limit: clampLimit(roomLimit), room_quantity: qty, is_active: true, created_by: sessionUserId });
    if (error && isMissingColumn(error)) ({ error } = await supabase.from("group_rooms").insert({ theme_id: roomThemeId, name: clean, slug, user_limit: clampLimit(roomLimit), is_active: true, created_by: sessionUserId }));
    setBusy(null); if (error) return note({ kind: "err", text: errMsg(error) });
    setRoomName(""); setRoomQuantity(5); note({ kind: "ok", text: `Room "${clean}" created (${qty} × ${clampLimit(roomLimit)} = ${qty * clampLimit(roomLimit)} seats).` }); setTab("rooms"); await load(true);
  }

  async function saveGroupRoom(room: GroupRoom) {
    const supabase = createSupabaseClient(); if (!supabase) return; setBusy(`group-${room.id}`);
    const qty = Math.min(200, Math.max(1, Math.round(room.room_quantity ?? 1)));
    let { error } = await supabase.from("group_rooms").update({ user_limit: clampLimit(room.user_limit), room_quantity: qty, is_active: room.is_active, name: room.name }).eq("id", room.id);
    if (error && isMissingColumn(error)) ({ error } = await supabase.from("group_rooms").update({ user_limit: clampLimit(room.user_limit), is_active: room.is_active, name: room.name }).eq("id", room.id));
    setBusy(null); if (error) return note({ kind: "err", text: errMsg(error) }); note({ kind: "ok", text: `Saved "${room.name}" (${qty} × ${clampLimit(room.user_limit)} seats).` }); await load(true);
  }

  async function scaleRoomPlusOne(room: GroupRoom) {
    const nextQty = Math.min(200, Math.max(1, (room.room_quantity ?? 1) + 1));
    await saveGroupRoom({ ...room, room_quantity: nextQty });
  }

  async function deleteGroupRoom(room: GroupRoom) {
    if (!window.confirm(`Delete room "${room.name}"?`)) return;
    const supabase = createSupabaseClient(); if (!supabase) return; setBusy(`del-group-${room.id}`);
    const { error } = await supabase.from("group_rooms").delete().eq("id", room.id);
    setBusy(null); if (error) return note({ kind: "err", text: errMsg(error) });
    note({ kind: "ok", text: `Deleted room "${room.name}".` }); await load(true);
  }

  async function syncCuratedRooms() {
    const supabase = createSupabaseClient(); if (!supabase) return;
    setBusy("sync-curated");
    let added = 0;
    for (const room of CURATED_ROOMS) {
      const dbKind: ThemeKind = room.category === "one-to-one" ? "blind_date_1to1" : "group";
      const iconChar = room.slug === "velvet-blind-date" ? "◐" : room.slug === "midnight-music" ? "♪" : room.slug === "rainy-chai-club" ? "♨" : "△";
      const themePayload: Record<string, unknown> = {
        slug: room.slug, name: room.name, kind: dbKind, user_limit: room.seatsPerRoom, is_active: true,
        description: room.description, tagline: room.tagline, icon: iconChar, accent_color: room.accent, accent_soft: room.accentSoft,
      };
      let { data: tRow, error: tErr } = await supabase.from("room_themes").upsert(themePayload, { onConflict: "slug" }).select("id").maybeSingle();
      if (tErr && isMissingColumn(tErr)) {
        ({ data: tRow, error: tErr } = await supabase.from("room_themes").upsert({ slug: room.slug, name: room.name, kind: dbKind, user_limit: room.seatsPerRoom, is_active: true, description: room.tagline }, { onConflict: "slug" }).select("id").maybeSingle());
      }
      if (tErr) { setBusy(null); return note({ kind: "err", text: errMsg(tErr) }); }
      if (room.category === "group" && tRow?.id) {
        const gPayload: Record<string, unknown> = {
          theme_id: tRow.id, name: room.name, slug: room.slug, user_limit: room.seatsPerRoom, room_quantity: room.shardCount, is_active: true, created_by: sessionUserId,
        };
        let { error: gErr } = await supabase.from("group_rooms").upsert(gPayload, { onConflict: "slug" });
        if (gErr && isMissingColumn(gErr)) {
          ({ error: gErr } = await supabase.from("group_rooms").upsert({ theme_id: tRow.id, name: room.name, slug: room.slug, user_limit: room.seatsPerRoom, is_active: true, created_by: sessionUserId }, { onConflict: "slug" }));
        }
        if (gErr) { setBusy(null); return note({ kind: "err", text: errMsg(gErr) }); }
      }
      added += 1;
    }
    setBusy(null);
    note({ kind: "ok", text: `Synced ${added} curated rooms & themes into the database.` });
    await load(true);
  }

  async function toggleBan(user: AdminUser) {
    const supabase = createSupabaseClient(); if (!supabase) return;
    const isBanned = !!(user.room_banned_until && Date.parse(user.room_banned_until) > Date.now());
    const until = isBanned ? null : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
    setBusy(`user-${user.id}`);
    const { error } = await supabase.rpc("admin_set_room_ban", { p_user_id: user.id, p_banned_until: until });
    setBusy(null);
    if (error) return note({ kind: "err", text: isMissingColumn(error) ? "User ban needs the latest migration (room_banned_until / admin_set_room_ban)." : errMsg(error) });
    note({ kind: "ok", text: isBanned ? `Unbanned ${user.name || user.email || "user"}.` : `Banned ${user.name || user.email || "user"} for 7 days.` });
    await load(true);
  }

  async function copyUserId(id: string) {
    try {
      await navigator.clipboard.writeText(id);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1600);
    } catch {
      setCopiedId(null);
    }
  }

  const themeOptions = groupThemes.map((t) => ({ value: t.id, label: t.name + (t.is_active ? "" : " (inactive)") }));

  return (
    <main className="admin-shell" id="admin-main">
      <a className="admin-skip" href="#admin-content">Skip to content</a>
      <header className="admin-topbar">
        <div className="admin-brand">
          <div className="admin-brand-mark" aria-hidden="true">SP</div>
          <div>
            <p className="admin-eyebrow">Same Page / Admin command center</p>
            <h1 className="admin-title">Operations</h1>
            <p className="admin-subtitle">Manage 1-on-1 themes, sharded group rooms, moderation, and users.</p>
          </div>
        </div>
        <div className="admin-topbar-right">
          <div className="admin-user-block"><span className="admin-user-label">Signed in</span><span className="admin-user" title={sessionEmail ?? undefined}>{sessionEmail ?? "Admin account"}</span></div>
          <Link className="admin-btn admin-btn-ghost" href="/">Live site &#8599;</Link>
          <button className="admin-btn admin-btn-ghost" type="button" onClick={() => void syncCuratedRooms()} disabled={loading || busy === "sync-curated"}>{busy === "sync-curated" ? "Syncing..." : "Sync rooms"}</button>
          <button className="admin-btn admin-btn-ghost" type="button" onClick={() => void load(true)} disabled={loading || refreshing}>{refreshing ? "Refreshing..." : "Refresh"}</button>
          <button className="admin-btn admin-btn-ghost" type="button" onClick={() => void signOutAdmin()}>Sign out</button>
        </div>
      </header>

      {notice ? (
        <div className={`admin-notice ${notice.kind === "err" ? "is-error" : "is-ok"}`} role="status" aria-live="polite">
          <span>{notice.text}</span>
          <button type="button" className="admin-notice-dismiss" onClick={() => setNotice(null)} aria-label="Dismiss message">Dismiss</button>
        </div>
      ) : null}

      <section className="admin-stats admin-stats-5" aria-label="Overview">
        <div className="admin-stat"><span className="admin-stat-value">{loading ? "-" : stats.total}</span><span className="admin-stat-label">Themes</span><span className="admin-stat-meta">{loading ? "Loading" : `${stats.activeThemes} active · ${stats.oneToOne} 1:1`}</span></div>
        <div className="admin-stat"><span className="admin-stat-value">{loading ? "-" : stats.rooms}</span><span className="admin-stat-label">Group templates</span><span className="admin-stat-meta">{loading ? "Loading" : `${stats.activeRooms} active · ${stats.totalShards} shards`}</span></div>
        <div className="admin-stat"><span className="admin-stat-value">{loading ? "-" : stats.totalSeats}</span><span className="admin-stat-label">Total capacity</span><span className="admin-stat-meta">Concurrent group seats</span></div>
        <div className="admin-stat"><span className="admin-stat-value">{loading ? "-" : stats.users}</span><span className="admin-stat-label">Users</span><span className="admin-stat-meta">{stats.banned} active ban{stats.banned === 1 ? "" : "s"}</span></div>
        <div className="admin-stat"><span className="admin-stat-value">{loading || reportsUnavailable ? "-" : stats.reports}</span><span className="admin-stat-label">Reports</span><span className="admin-stat-meta">{reportsUnavailable ? "Migration needed" : "Moderation queue"}</span></div>
      </section>

      <div className="admin-tabs" role="tablist" aria-label="Admin sections">
        {([
          { id: "overview", label: "Overview" },
          { id: "themes", label: `Themes (${themes.length})` },
          { id: "rooms", label: `Rooms (${groups.length})` },
          { id: "moderation", label: `Moderation${reports.length ? ` (${reports.length})` : ""}` },
          { id: "users", label: `Users (${users.length})` },
        ] as { id: Tab; label: string }[]).map((t) => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} className={`admin-tab ${tab === t.id ? "is-active" : ""}`} type="button" onClick={() => setTab(t.id)}>
            {t.label}
          </button>
        ))}
      </div>

      {/* OVERVIEW DASHBOARD */}
      {tab === "overview" ? (
        <div className="admin-overview-grid" id="admin-content">
          <section className="admin-card">
            <div className="admin-card-head">
              <div>
                <h2 className="admin-card-title">Sharded room capacity</h2>
                <p className="admin-card-desc">Visual breakdown of seats across every group room template.</p>
              </div>
            </div>
            {groups.length === 0 ? (
              <div className="admin-empty">
                No group rooms yet. Click <strong>Sync rooms</strong> above to load the 4 curated Same Page rooms.
              </div>
            ) : (
              <div className="admin-cap-bars">
                {groups.map((g) => {
                  const qty = Math.max(1, g.room_quantity ?? 1);
                  const total = g.user_limit * qty;
                  const pct = Math.max(6, Math.round((total / maxRoomSeats) * 100));
                  return (
                    <div key={g.id} className="admin-cap-row">
                      <div className="admin-cap-head">
                        <strong>{g.name}</strong>
                        <span className="admin-meta">{qty} × {g.user_limit} = {total} seats {g.is_active ? "" : "(inactive)"}</span>
                      </div>
                      <div className="admin-cap-track">
                        <span className={`admin-cap-fill ${g.is_active ? "" : "is-muted"}`} style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <aside className="admin-overview-side">
            <section className="admin-card">
              <div className="admin-card-head"><div><h2 className="admin-card-title">Quick actions</h2></div></div>
              <div className="admin-quick-grid">
                <button type="button" className="admin-quick-btn" onClick={() => setTab("themes")}>+ Create theme</button>
                <button type="button" className="admin-quick-btn" onClick={() => setTab("rooms")}>+ Create room</button>
                <button type="button" className="admin-quick-btn" onClick={() => setTab("moderation")}>Review reports</button>
                <button type="button" className="admin-quick-btn" onClick={() => void syncCuratedRooms()} disabled={busy === "sync-curated"}>Sync curated rooms</button>
              </div>
            </section>

            <section className="admin-card">
              <div className="admin-card-head"><div><h2 className="admin-card-title">System health</h2></div></div>
              <ul className="admin-health-list">
                <li>
                  <span>Database connection</span>
                  <span className="admin-health-badge is-ok">Connected</span>
                </li>
                <li>
                  <span>Room sharding column</span>
                  <span className={`admin-health-badge ${shardingReady ? "is-ok" : "is-warn"}`}>{shardingReady ? "Ready" : "Run migration"}</span>
                </li>
                <li>
                  <span>Moderation reports table</span>
                  <span className={`admin-health-badge ${!reportsUnavailable ? "is-ok" : "is-warn"}`}>{!reportsUnavailable ? "Ready" : "Check RLS"}</span>
                </li>
                <li>
                  <span>Active 1-on-1 themes</span>
                  <span className="admin-health-badge is-ok">{stats.oneToOne}</span>
                </li>
              </ul>
            </section>
          </aside>
        </div>
      ) : null}

      {/* THEMES TAB */}
      {tab === "themes" ? (
        <div className="admin-layout" id="admin-content">
          <section className="admin-card admin-card-form">
            <div className="admin-card-head"><div><h2 className="admin-card-title">Create theme</h2><p className="admin-card-desc">A theme controls the room vibe and how it appears to users.</p></div></div>
            <div className="admin-form">
              <label className="admin-field"><span>Theme name</span><input value={name} onChange={(e) => setName(e.target.value)} placeholder="For example, Late night talks" maxLength={80} /></label>
              <label className="admin-field"><span>Tagline (shown to users)</span><input value={tagline} onChange={(e) => setTagline(e.target.value)} placeholder="A short vibe line" maxLength={120} /></label>
              <div className="admin-field-row">
                <div className="admin-field"><span>Type</span><AdminSelect value={kind} options={KIND_OPTIONS} onChange={setKind} ariaLabel="Theme type" /></div>
                <label className="admin-field"><span>User limit</span><input type="number" min={LIMIT_MIN} max={LIMIT_MAX} value={limit} onChange={(e) => setLimit(clampLimit(Number(e.target.value || LIMIT_MIN)))} /></label>
              </div>
              <div className="admin-field"><span>Visual preset</span>
                <div className="admin-preset-row">
                  {THEME_PRESETS.map((p) => (
                    <button key={p.label} type="button" className={`admin-preset ${accent === p.accent && accentSoft === p.soft ? "is-active" : ""}`} onClick={() => { setAccent(p.accent); setAccentSoft(p.soft); setIcon(p.icon); }}>
                      <span className="admin-preset-swatch" style={{ background: `linear-gradient(135deg, ${p.accent}, ${p.soft})` }} aria-hidden="true" />
                      <span>{p.label}</span>
                    </button>
                  ))}
                </div>
              </div>
              <div className="admin-field-row">
                <label className="admin-field"><span>Icon</span><input value={icon} onChange={(e) => setIcon(e.target.value)} maxLength={4} placeholder="✦" /></label>
                <div className="admin-field"><span>Accent colors</span><div className="admin-color-row"><input className="admin-color" type="color" value={accent} onChange={(e) => setAccent(e.target.value)} aria-label="Accent color" /><input className="admin-color" type="color" value={accentSoft} onChange={(e) => setAccentSoft(e.target.value)} aria-label="Secondary accent color" /></div></div>
              </div>
              <div className="admin-field"><span>Preview (how users see it)</span>
                <div className="admin-theme-preview" style={{ ["--t-accent" as string]: accent, ["--t-soft" as string]: accentSoft }}>
                  <div className="admin-theme-preview-icon" aria-hidden="true">{icon || "✦"}</div>
                  <div><div className="admin-theme-preview-name">{name.trim() || "Theme name"}</div><div className="admin-theme-preview-tag">{tagline.trim() || "A short vibe line shown to users."}</div></div>
                  <span className="admin-theme-preview-kind">{kindLabel(kind)}</span>
                </div>
              </div>
              <div className="admin-form-actions">
                <button className="admin-btn" type="button" disabled={busy === "create-theme" || !name.trim()} onClick={() => void createTheme()}>{busy === "create-theme" ? "Creating..." : "Create theme"}</button>
              </div>
            </div>
          </section>

          <section className="admin-card">
            <div className="admin-card-head admin-card-head-row">
              <div><h2 className="admin-card-title">Themes</h2><p className="admin-card-desc">Edit, activate, delete, or set limits. Users see active themes.</p></div>
              <div className="admin-filters">
                <label className="admin-field admin-field-compact"><span className="admin-sr">Search themes</span><input className="admin-input admin-input-search" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search themes" /></label>
                <div className="admin-field admin-field-compact"><span className="admin-sr">Filter by type</span><AdminSelect value={kindFilter} options={FILTER_OPTIONS} onChange={setKindFilter} ariaLabel="Filter themes by type" /></div>
              </div>
            </div>
            {loading ? <div className="admin-empty">Loading themes...</div> : filteredThemes.length === 0 ? <div className="admin-empty">{themes.length === 0 ? "No themes yet. Click Sync rooms or create one." : "No themes match this search."}</div> : (
              <div className="admin-theme-list">
                {filteredThemes.map((t) => (
                  <div key={t.id} className="admin-theme-row" style={{ ["--t-accent" as string]: t.accent_color || "#e7b56f", ["--t-soft" as string]: t.accent_soft || "#8fd3d8" }}>
                    <div className="admin-theme-row-preview">
                      <div className="admin-theme-preview-icon" aria-hidden="true">{t.icon || "✦"}</div>
                      <div className="admin-theme-row-main">
                        <input className="admin-input admin-input-inline-title" value={t.name} onChange={(e) => setThemes((cur) => cur.map((x) => x.id === t.id ? { ...x, name: e.target.value } : x))} aria-label={`Theme name for ${t.name}`} />
                        <input className="admin-input admin-input-inline-sub" value={t.tagline ?? ""} onChange={(e) => setThemes((cur) => cur.map((x) => x.id === t.id ? { ...x, tagline: e.target.value } : x))} placeholder="Tagline shown to users" aria-label={`Tagline for ${t.name}`} />
                        <div className="admin-meta">{kindLabel(t.kind)}{t.kind === "group" ? ` · ${roomsByTheme.get(t.id) ?? 0} room${(roomsByTheme.get(t.id) ?? 0) === 1 ? "" : "s"}` : " · 1:1 queue"}</div>
                      </div>
                    </div>
                    <div className="admin-theme-row-controls">
                      <label className="admin-field admin-field-compact"><span className="admin-sr">Limit</span><input className="admin-input admin-input-limit" type="number" min={LIMIT_MIN} max={LIMIT_MAX} value={t.user_limit} onChange={(e) => setThemes((cur) => cur.map((x) => x.id === t.id ? { ...x, user_limit: clampLimit(Number(e.target.value || LIMIT_MIN)) } : x))} aria-label={`Limit for ${t.name}`} /></label>
                      <label className="admin-field admin-field-compact"><span className="admin-sr">Accent</span><input className="admin-color" type="color" value={t.accent_color || "#e7b56f"} onChange={(e) => setThemes((cur) => cur.map((x) => x.id === t.id ? { ...x, accent_color: e.target.value } : x))} aria-label={`Accent for ${t.name}`} /></label>
                      <label className="admin-field admin-field-compact"><span className="admin-sr">Secondary</span><input className="admin-color" type="color" value={t.accent_soft || "#8fd3d8"} onChange={(e) => setThemes((cur) => cur.map((x) => x.id === t.id ? { ...x, accent_soft: e.target.value } : x))} aria-label={`Secondary color for ${t.name}`} /></label>
                      <button type="button" className={`admin-pill ${t.is_active ? "is-active" : ""}`} aria-pressed={t.is_active} onClick={() => setThemes((cur) => cur.map((x) => x.id === t.id ? { ...x, is_active: !x.is_active } : x))}><span className="admin-pill-dot" aria-hidden="true" />{t.is_active ? "Active" : "Inactive"}</button>
                      <button className="admin-btn admin-btn-ghost admin-btn-small" type="button" disabled={busy === `theme-${t.id}`} onClick={() => void saveTheme(t)}>{busy === `theme-${t.id}` ? "Saving..." : "Save"}</button>
                      <button className="admin-btn admin-btn-danger admin-btn-small" type="button" disabled={busy === `del-theme-${t.id}`} onClick={() => void deleteTheme(t)}>Delete</button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      ) : null}

      {/* ROOMS TAB */}
      {tab === "rooms" ? (
        <div className="admin-layout" id="admin-content">
          <section className="admin-card admin-card-form">
            <div className="admin-card-head"><div><h2 className="admin-card-title">Create group room</h2><p className="admin-card-desc">Pick a group theme, set seats per room, and choose how many shards to run.</p></div></div>
            <div className="admin-form">
              <label className="admin-field"><span>Room name</span><input value={roomName} onChange={(e) => setRoomName(e.target.value)} placeholder="For example, Night owls" maxLength={80} /></label>
              <div className="admin-field"><span>Theme</span>
                {themeOptions.length > 0 ? <AdminSelect value={roomThemeId} options={themeOptions} onChange={setRoomThemeId} ariaLabel="Room theme" /> : <div className="admin-empty">Create a group theme first.</div>}
              </div>
              <div className="admin-field-row">
                <label className="admin-field"><span>Seats per room</span><input type="number" min={LIMIT_MIN} max={LIMIT_MAX} value={roomLimit} onChange={(e) => setRoomLimit(clampLimit(Number(e.target.value || LIMIT_MIN)))} /></label>
                <label className="admin-field"><span>Room quantity (shards)</span><input type="number" min={1} max={200} value={roomQuantity} onChange={(e) => setRoomQuantity(Math.min(200, Math.max(1, Math.round(Number(e.target.value || 1)))))} /></label>
              </div>
              <p className="admin-meta">Total capacity: <strong>{clampLimit(roomLimit) * Math.max(1, roomQuantity)}</strong> concurrent users across {Math.max(1, roomQuantity)} lightweight instance{roomQuantity === 1 ? "" : "s"}.</p>
              <div className="admin-form-actions"><button className="admin-btn" type="button" disabled={busy === "create-room" || !roomName.trim() || !roomThemeId} onClick={() => void createGroupRoom()}>{busy === "create-room" ? "Creating..." : "Create room"}</button></div>
            </div>
          </section>
          <section className="admin-card">
            <div className="admin-card-head"><div><h2 className="admin-card-title">Group rooms</h2><p className="admin-card-desc">Scale shards up with one click, edit seats, preview, or delete.</p></div></div>
            {loading ? <div className="admin-empty">Loading rooms...</div> : groups.length === 0 ? <div className="admin-empty">No group rooms yet. Click Sync rooms or create one.</div> : (
              <div className="admin-table-wrap">
                <table className="admin-table"><thead><tr><th>Name</th><th>Theme</th><th className="admin-th-limit">Seats</th><th className="admin-th-limit">Qty</th><th className="admin-th-status">Status</th><th className="admin-th-actions"><span className="admin-sr">Actions</span></th></tr></thead>
                  <tbody>{groups.map((g) => (
                    <tr key={g.id}>
                      <td className="admin-cell-name">
                        <input className="admin-input admin-input-inline-title" value={g.name} onChange={(e) => setGroups((cur) => cur.map((x) => x.id === g.id ? { ...x, name: e.target.value } : x))} aria-label={`Room name ${g.name}`} />
                        <div className="admin-meta">{(g.room_quantity ?? 1) * g.user_limit} total seats{g.slug ? ` · /rooms/${g.slug}` : ""}</div>
                      </td>
                      <td><span className="admin-type">{g.theme_id ? (themes.find((x) => x.id === g.theme_id)?.name ?? "Group theme") : "No theme"}</span></td>
                      <td className="admin-cell-limit"><label className="admin-field admin-field-compact"><span className="admin-sr">Seats per room</span><input className="admin-input admin-input-limit" type="number" min={LIMIT_MIN} max={LIMIT_MAX} value={g.user_limit} onChange={(e) => setGroups((cur) => cur.map((x) => x.id === g.id ? { ...x, user_limit: clampLimit(Number(e.target.value || LIMIT_MIN)) } : x))} /></label></td>
                      <td className="admin-cell-limit"><label className="admin-field admin-field-compact"><span className="admin-sr">Room quantity</span><input className="admin-input admin-input-limit" type="number" min={1} max={200} value={g.room_quantity ?? 1} onChange={(e) => setGroups((cur) => cur.map((x) => x.id === g.id ? { ...x, room_quantity: Math.min(200, Math.max(1, Math.round(Number(e.target.value || 1)))) } : x))} /></label></td>
                      <td className="admin-cell-status"><button type="button" className={`admin-pill ${g.is_active ? "is-active" : ""}`} aria-pressed={g.is_active} onClick={() => setGroups((cur) => cur.map((x) => x.id === g.id ? { ...x, is_active: !x.is_active } : x))}><span className="admin-pill-dot" aria-hidden="true" />{g.is_active ? "Active" : "Inactive"}</button></td>
                      <td className="admin-cell-actions">
                        <div className="admin-row-btns">
                          <button className="admin-btn admin-btn-ghost admin-btn-small" type="button" disabled={busy === `group-${g.id}`} onClick={() => void scaleRoomPlusOne(g)}>+1 shard</button>
                          <button className="admin-btn admin-btn-ghost admin-btn-small" type="button" disabled={busy === `group-${g.id}`} onClick={() => void saveGroupRoom(g)}>{busy === `group-${g.id}` ? "Saving..." : "Save"}</button>
                          <button className="admin-btn admin-btn-danger admin-btn-small" type="button" disabled={busy === `del-group-${g.id}`} onClick={() => void deleteGroupRoom(g)}>Del</button>
                        </div>
                      </td>
                    </tr>
                  ))}</tbody></table>
              </div>
            )}
          </section>
        </div>
      ) : null}

      {/* MODERATION TAB */}
      {tab === "moderation" ? (
        <section className="admin-card" id="admin-content">
          <div className="admin-card-head admin-card-head-row">
            <div><h2 className="admin-card-title">Moderation reports</h2><p className="admin-card-desc">Safety reports submitted from 1-on-1 rooms and instant chat.</p></div>
            <div className="admin-filters">
              <label className="admin-field admin-field-compact"><span className="admin-sr">Search reports</span><input className="admin-input admin-input-search" type="search" value={reportQuery} onChange={(e) => setReportQuery(e.target.value)} placeholder="Search reason or note" /></label>
            </div>
          </div>
          {loading ? <div className="admin-empty">Loading reports...</div> : reportsUnavailable ? (
            <div className="admin-empty">Reports table is not accessible with current RLS policies. Apply the latest Supabase migrations to inspect live reports.</div>
          ) : filteredReports.length === 0 ? (
            <div className="admin-empty">No moderation reports yet — the rooms are calm.</div>
          ) : (
            <div className="admin-report-list">
              {filteredReports.map((r) => (
                <article key={r.id} className="admin-report-card">
                  <div className="admin-report-head">
                    <strong>{r.reason}</strong>
                    <span className="admin-meta">{r.phase || "room"} · {r.created_at ? new Date(r.created_at).toLocaleString() : "Recent"}</span>
                  </div>
                  {r.note ? <p className="admin-report-note">{r.note}</p> : <p className="admin-meta">No additional note provided.</p>}
                  {r.room_id ? <span className="admin-meta">Room ID: {r.room_id}</span> : null}
                </article>
              ))}
            </div>
          )}
        </section>
      ) : null}

      {/* USERS TAB */}
      {tab === "users" ? (
        <section className="admin-card" id="admin-content">
          <div className="admin-card-head admin-card-head-row">
            <div><h2 className="admin-card-title">Users</h2><p className="admin-card-desc">Filter by role or ban status. Ban blocks room access for 7 days (reversible).</p></div>
            <div className="admin-filters">
              <div className="admin-chip-group" role="group" aria-label="Filter users">
                {(["all", "admins", "users", "banned"] as UserFilter[]).map((f) => (
                  <button key={f} type="button" className={`admin-chip-btn ${userFilter === f ? "is-active" : ""}`} onClick={() => setUserFilter(f)}>
                    {f === "all" ? "All" : f === "admins" ? "Admins" : f === "users" ? "Users" : "Banned"}
                  </button>
                ))}
              </div>
              <label className="admin-field admin-field-compact"><span className="admin-sr">Search users</span><input className="admin-input admin-input-search" type="search" value={userQuery} onChange={(e) => setUserQuery(e.target.value)} placeholder="Search name, email, or ID" /></label>
            </div>
          </div>
          {loading ? <div className="admin-empty">Loading users...</div> : filteredUsers.length === 0 ? <div className="admin-empty">{users.length === 0 ? "No user profiles visible. Confirm the admin RLS policy/migration is applied." : "No users match this filter."}</div> : (
            <div className="admin-table-wrap">
              <table className="admin-table"><thead><tr><th>User</th><th>Role</th><th>Status</th><th className="admin-th-actions"><span className="admin-sr">Actions</span></th></tr></thead>
                <tbody>{filteredUsers.map((u) => {
                  const banned = !!(u.room_banned_until && Date.parse(u.room_banned_until) > Date.now());
                  return (
                    <tr key={u.id}>
                      <td className="admin-cell-name"><div className="admin-strong">{u.name || "Unnamed user"}</div><div className="admin-meta">{u.email || u.id}</div></td>
                      <td><span className="admin-type">{u.is_admin ? "Admin" : "User"}</span></td>
                      <td><span className={`admin-type ${banned ? "is-danger" : ""}`}>{bannedLabel(u.room_banned_until)}</span></td>
                      <td className="admin-cell-actions">
                        <div className="admin-row-btns">
                          <button className="admin-btn admin-btn-ghost admin-btn-small" type="button" onClick={() => void copyUserId(u.id)}>{copiedId === u.id ? "Copied" : "Copy ID"}</button>
                          {u.is_admin ? <span className="admin-meta">Protected</span> : (
                            <button className="admin-btn admin-btn-ghost admin-btn-small" type="button" disabled={busy === `user-${u.id}`} onClick={() => void toggleBan(u)}>{busy === `user-${u.id}` ? "Saving..." : banned ? "Unban" : "Ban 7d"}</button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}</tbody></table>
            </div>
          )}
        </section>
      ) : null}
    </main>
  );
}
