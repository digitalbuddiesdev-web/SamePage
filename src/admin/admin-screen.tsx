"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient as createSupabaseClient } from "@/lib/supabase/client";
import { useStore } from "@/lib/store";
import { AdminSelect } from "@/admin/admin-select";
import { CURATED_ROOMS } from "@/lib/rooms";

type ThemeKind = "group" | "blind_date_1to1";
type Theme = { id: string; slug?: string | null; name: string; kind: ThemeKind; user_limit: number; is_active: boolean; tagline?: string | null; icon?: string | null; icon_url?: string | null; accent_color?: string | null; accent_soft?: string | null };
type GroupRoom = { id: string; slug?: string | null; name: string; theme_id: string | null; user_limit: number; room_quantity?: number | null; icon_url?: string | null; is_active: boolean };
type AdminUser = { id: string; email: string | null; name: string | null; created_at?: string | null; room_banned_until: string | null; is_admin: boolean };
type ModReport = { id: string; reason: string; note?: string | null; phase?: string | null; created_at?: string | null; room_id?: string | null };
type Notice = { kind: "ok" | "err"; text: string };
type Tab = "overview" | "themes" | "rooms" | "moderation" | "users";
type UserFilter = "all" | "admins" | "users" | "banned";

const LIMIT_MIN = 2;
const LIMIT_MAX = 500;
const THEME_PRESETS = [
  { label: "Rose", accent: "#ff7fc4", soft: "#727fff", icon: "◐" },
  { label: "Vinyl", accent: "#727fff", soft: "#9d8cff", icon: "♪" },
  { label: "Chai", accent: "#f5b864", soft: "#c98562", icon: "♨" },
  { label: "Prism", accent: "#7be6d8", soft: "#727fff", icon: "△" },
];

function clampLimit(value: number) { return !Number.isFinite(value) ? LIMIT_MIN : Math.min(LIMIT_MAX, Math.max(LIMIT_MIN, Math.round(value))); }
function slugify(value: string) { return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, ""); }
function kindLabel(kind: ThemeKind) { return kind === "group" ? "Group" : "1:1"; }
function errMsg(e: unknown) { return e instanceof Error ? e.message : typeof e === "object" && e && "message" in e ? String((e as { message: unknown }).message) : "Something went wrong."; }
function isMissingColumn(err: unknown) { const m = errMsg(err).toLowerCase(); return (m.includes("column") || m.includes("relation")) && (m.includes("does not exist") || m.includes("schema cache")); }
function bannedLabel(until: string | null) { if (!until) return "Active"; const t = Date.parse(until); return Number.isFinite(t) && t > Date.now() ? `Banned · ${new Date(t).toLocaleDateString()}` : "Active"; }

const KIND_OPTIONS: { value: ThemeKind; label: string }[] = [
  { value: "group", label: "Group room" },
  { value: "blind_date_1to1", label: "1:1 blind date" },
];
const FILTER_OPTIONS: { value: "all" | ThemeKind; label: string }[] = [
  { value: "all", label: "All types" },
  { value: "group", label: "Group" },
  { value: "blind_date_1to1", label: "1:1" },
];

const TAB_META: Record<Tab, { title: string; desc: string }> = {
  overview: { title: "Overview", desc: "Capacity, health, and quick controls at a glance." },
  themes: { title: "Themes", desc: "1-on-1 and group room vibes shown to users." },
  rooms: { title: "Rooms", desc: "Manage sharded group rooms and seat limits." },
  moderation: { title: "Moderation", desc: "Safety reports from rooms and instant chat." },
  users: { title: "Users", desc: "Directory, roles, and reversible 7-day bans." },
};

export function AdminScreen() {
  const router = useRouter();
  const { sessionEmail, sessionUserId } = useStore();
  const [tab, setTab] = useState<Tab>("overview");
  const [showThemeForm, setShowThemeForm] = useState(false);
  const [showRoomForm, setShowRoomForm] = useState(false);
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
  const [themeIconUrl, setThemeIconUrl] = useState<string | null>(null);
  const [accent, setAccent] = useState("#ff7fc4");
  const [accentSoft, setAccentSoft] = useState("#727fff");

  // room form
  const [roomName, setRoomName] = useState("");
  const [roomThemeId, setRoomThemeId] = useState("");
  const [roomLimit, setRoomLimit] = useState(20);
  const [roomQuantity, setRoomQuantity] = useState(5);
  const [roomIconUrl, setRoomIconUrl] = useState<string | null>(null);

  function note(next: Notice) { setNotice(next); }

  async function uploadIconFile(file: File, prefix: string): Promise<string | null> {
    if (!file.type.startsWith("image/")) {
      note({ kind: "err", text: "Please choose a valid image file (PNG, JPG, WebP, or SVG)." });
      return null;
    }
    if (file.size > 2 * 1024 * 1024) {
      note({ kind: "err", text: "Icon image must be under 2 MB." });
      return null;
    }
    const supabase = createSupabaseClient();
    if (!supabase) return null;
    const ext = (file.name.split(".").pop() || "png").toLowerCase().replace(/[^a-z0-9]/g, "") || "png";
    const path = `${prefix}-${Date.now()}.${ext}`;
    setBusy(`upload-${prefix}`);
    const { error } = await supabase.storage.from("room-icons").upload(path, file, { upsert: true, contentType: file.type });
    setBusy(null);
    if (error) {
      note({ kind: "err", text: errMsg(error) });
      return null;
    }
    const { data } = supabase.storage.from("room-icons").getPublicUrl(path);
    note({ kind: "ok", text: "Icon image uploaded." });
    return data.publicUrl;
  }

  const load = useCallback(async (showRefreshing = false) => {
    const supabase = createSupabaseClient();
    if (!supabase) { setLoading(false); setNotice({ kind: "err", text: "Supabase is not configured." }); return; }
    if (showRefreshing) setRefreshing(true); else setLoading(true);

    let tRes = await supabase.from("room_themes").select("id,slug,name,kind,user_limit,is_active,tagline,icon,icon_url,accent_color,accent_soft").order("created_at", { ascending: false });
    if (tRes.error && isMissingColumn(tRes.error)) tRes = await supabase.from("room_themes").select("id,slug,name,kind,user_limit,is_active,tagline,icon,accent_color,accent_soft").order("created_at", { ascending: false }) as typeof tRes;
    if (tRes.error && isMissingColumn(tRes.error)) tRes = await supabase.from("room_themes").select("id,name,kind,user_limit,is_active").order("created_at", { ascending: false }) as typeof tRes;

    let gRes = await supabase.from("group_rooms").select("id,slug,name,theme_id,user_limit,room_quantity,icon_url,is_active").order("created_at", { ascending: false });
    if (gRes.error && isMissingColumn(gRes.error)) {
      gRes = await supabase.from("group_rooms").select("id,slug,name,theme_id,user_limit,room_quantity,is_active").order("created_at", { ascending: false }) as typeof gRes;
    }
    if (gRes.error && isMissingColumn(gRes.error)) {
      setShardingReady(false);
      gRes = await supabase.from("group_rooms").select("id,slug,name,theme_id,user_limit,is_active").order("created_at", { ascending: false }) as typeof gRes;
    } else if (!gRes.error) {
      setShardingReady(true);
    }

    let uRes = await supabase.from("profiles").select("id,email,name,created_at,room_banned_until,is_admin").order("created_at", { ascending: false }).limit(200);
    if (uRes.error && isMissingColumn(uRes.error)) uRes = await supabase.from("profiles").select("id,email,name,is_admin").order("created_at", { ascending: false }).limit(200) as typeof uRes;

    const rRes = await supabase.from("reports").select("id,reason,note,phase,created_at,room_id").order("created_at", { ascending: false }).limit(100);
    if (rRes.error) setReportsUnavailable(true);
    else { setReportsUnavailable(false); setReports((rRes.data as ModReport[]) ?? []); }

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
    return themes.filter((t) => (kindFilter === "all" || t.kind === kindFilter) && (!q || t.name.toLowerCase().includes(q) || (t.tagline ?? "").toLowerCase().includes(q)));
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
    const clean = name.trim(); if (!clean) return;
    const supabase = createSupabaseClient(); if (!supabase) return;
    setBusy("create-theme");
    const base = slugify(clean) || "theme"; const slug = `${base}-${Date.now().toString().slice(-5)}`;
    const payload: Record<string, unknown> = { slug, name: clean, kind, user_limit: clampLimit(limit), is_active: true, description: tagline.trim(), tagline: tagline.trim(), icon: icon.trim() || "✦", icon_url: themeIconUrl, accent_color: accent, accent_soft: accentSoft };
    let { error } = await supabase.from("room_themes").insert(payload);
    if (error && isMissingColumn(error)) ({ error } = await supabase.from("room_themes").insert({ slug, name: clean, kind, user_limit: clampLimit(limit), is_active: true, description: tagline.trim(), tagline: tagline.trim(), icon: icon.trim() || "✦", accent_color: accent, accent_soft: accentSoft }));
    if (error && isMissingColumn(error)) ({ error } = await supabase.from("room_themes").insert({ slug, name: clean, kind, user_limit: clampLimit(limit), is_active: true, description: tagline.trim() }));
    setBusy(null);
    if (error) return note({ kind: "err", text: errMsg(error) });
    setName(""); setTagline(""); setThemeIconUrl(null); setShowThemeForm(false); note({ kind: "ok", text: `Created "${clean}".` }); await load(true);
  }

  async function saveTheme(t: Theme) {
    const supabase = createSupabaseClient(); if (!supabase) return; setBusy(`theme-${t.id}`);
    const payload: Record<string, unknown> = { user_limit: clampLimit(t.user_limit), is_active: t.is_active, name: t.name, tagline: (t.tagline ?? "").trim(), description: (t.tagline ?? "").trim(), icon: (t.icon ?? "").trim() || "✦", icon_url: t.icon_url ?? null, accent_color: t.accent_color || "#e7b56f", accent_soft: t.accent_soft || "#8fd3d8" };
    let { error } = await supabase.from("room_themes").update(payload).eq("id", t.id);
    if (error && isMissingColumn(error)) ({ error } = await supabase.from("room_themes").update({ user_limit: clampLimit(t.user_limit), is_active: t.is_active, name: t.name, tagline: (t.tagline ?? "").trim(), description: (t.tagline ?? "").trim(), icon: (t.icon ?? "").trim() || "✦", accent_color: t.accent_color || "#e7b56f", accent_soft: t.accent_soft || "#8fd3d8" }).eq("id", t.id));
    if (error && isMissingColumn(error)) ({ error } = await supabase.from("room_themes").update({ user_limit: clampLimit(t.user_limit), is_active: t.is_active, name: t.name, description: (t.tagline ?? "").trim() }).eq("id", t.id));
    setBusy(null); if (error) return note({ kind: "err", text: errMsg(error) }); note({ kind: "ok", text: `Saved "${t.name}".` }); await load(true);
  }

  async function deleteTheme(t: Theme) {
    if (!window.confirm(`Delete "${t.name}"?`)) return;
    const supabase = createSupabaseClient(); if (!supabase) return; setBusy(`del-theme-${t.id}`);
    const { error } = await supabase.from("room_themes").delete().eq("id", t.id);
    setBusy(null); if (error) return note({ kind: "err", text: errMsg(error) });
    note({ kind: "ok", text: `Deleted "${t.name}".` }); await load(true);
  }

  async function createGroupRoom() {
    const clean = roomName.trim(); if (!clean || !roomThemeId) return;
    const supabase = createSupabaseClient(); if (!supabase) return; setBusy("create-room");
    const base = slugify(clean) || "room"; const slug = `${base}-${Date.now().toString().slice(-5)}`;
    const qty = Math.min(200, Math.max(1, Math.round(roomQuantity || 1)));
    let { error } = await supabase.from("group_rooms").insert({ theme_id: roomThemeId, name: clean, slug, user_limit: clampLimit(roomLimit), room_quantity: qty, icon_url: roomIconUrl, is_active: true, created_by: sessionUserId });
    if (error && isMissingColumn(error)) ({ error } = await supabase.from("group_rooms").insert({ theme_id: roomThemeId, name: clean, slug, user_limit: clampLimit(roomLimit), room_quantity: qty, is_active: true, created_by: sessionUserId }));
    if (error && isMissingColumn(error)) ({ error } = await supabase.from("group_rooms").insert({ theme_id: roomThemeId, name: clean, slug, user_limit: clampLimit(roomLimit), is_active: true, created_by: sessionUserId }));
    setBusy(null); if (error) return note({ kind: "err", text: errMsg(error) });
    setRoomName(""); setRoomQuantity(5); setRoomIconUrl(null); setShowRoomForm(false); note({ kind: "ok", text: `Created "${clean}" (${qty * clampLimit(roomLimit)} seats).` }); await load(true);
  }

  async function saveGroupRoom(room: GroupRoom) {
    const supabase = createSupabaseClient(); if (!supabase) return; setBusy(`group-${room.id}`);
    const qty = Math.min(200, Math.max(1, Math.round(room.room_quantity ?? 1)));
    let { error } = await supabase.from("group_rooms").update({ user_limit: clampLimit(room.user_limit), room_quantity: qty, icon_url: room.icon_url ?? null, is_active: room.is_active, name: room.name }).eq("id", room.id);
    if (error && isMissingColumn(error)) ({ error } = await supabase.from("group_rooms").update({ user_limit: clampLimit(room.user_limit), room_quantity: qty, is_active: room.is_active, name: room.name }).eq("id", room.id));
    if (error && isMissingColumn(error)) ({ error } = await supabase.from("group_rooms").update({ user_limit: clampLimit(room.user_limit), is_active: room.is_active, name: room.name }).eq("id", room.id));
    setBusy(null); if (error) return note({ kind: "err", text: errMsg(error) }); note({ kind: "ok", text: `Saved "${room.name}".` }); await load(true);
  }

  async function deleteGroupRoom(room: GroupRoom) {
    if (!window.confirm(`Delete "${room.name}"?`)) return;
    const supabase = createSupabaseClient(); if (!supabase) return; setBusy(`del-group-${room.id}`);
    const { error } = await supabase.from("group_rooms").delete().eq("id", room.id);
    setBusy(null); if (error) return note({ kind: "err", text: errMsg(error) });
    note({ kind: "ok", text: `Deleted "${room.name}".` }); await load(true);
  }

  async function syncCuratedRooms() {
    const supabase = createSupabaseClient(); if (!supabase) return;
    setBusy("sync-curated");
    for (const room of CURATED_ROOMS) {
      const dbKind: ThemeKind = room.category === "one-to-one" ? "blind_date_1to1" : "group";
      const iconMap: Record<string, string> = {
        "velvet-blind-date": "◐",
        "stargazer-lounge": "✦",
        "honest-questions": "◈",
        "midnight-music": "♪",
        "rainy-chai-club": "♨",
        "creative-sparks": "△",
        "night-film-club": "◉",
        "city-night-owls": "☾",
      };
      const iconChar = iconMap[room.slug] || "✦";
      let { data: tRow, error: tErr } = await supabase.from("room_themes").upsert({
        slug: room.slug, name: room.name, kind: dbKind, user_limit: room.seatsPerRoom, is_active: true,
        description: room.description, tagline: room.tagline, icon: iconChar, accent_color: room.accent, accent_soft: room.accentSoft,
      }, { onConflict: "slug" }).select("id").maybeSingle();
      if (tErr && isMissingColumn(tErr)) {
        ({ data: tRow, error: tErr } = await supabase.from("room_themes").upsert({ slug: room.slug, name: room.name, kind: dbKind, user_limit: room.seatsPerRoom, is_active: true, description: room.tagline }, { onConflict: "slug" }).select("id").maybeSingle());
      }
      if (tErr) { setBusy(null); return note({ kind: "err", text: errMsg(tErr) }); }
      if (room.category === "group" && tRow?.id) {
        let { error: gErr } = await supabase.from("group_rooms").upsert({
          theme_id: tRow.id, name: room.name, slug: room.slug, user_limit: room.seatsPerRoom, room_quantity: room.shardCount, is_active: true, created_by: sessionUserId,
        }, { onConflict: "slug" });
        if (gErr && isMissingColumn(gErr)) {
          ({ error: gErr } = await supabase.from("group_rooms").upsert({ theme_id: tRow.id, name: room.name, slug: room.slug, user_limit: room.seatsPerRoom, is_active: true, created_by: sessionUserId }, { onConflict: "slug" }));
        }
        if (gErr) { setBusy(null); return note({ kind: "err", text: errMsg(gErr) }); }
      }
    }
    setBusy(null);
    note({ kind: "ok", text: "Synced all 4 curated rooms." });
    await load(true);
  }

  async function toggleBan(user: AdminUser) {
    const supabase = createSupabaseClient(); if (!supabase) return;
    const isBanned = !!(user.room_banned_until && Date.parse(user.room_banned_until) > Date.now());
    const until = isBanned ? null : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
    setBusy(`user-${user.id}`);
    const { error } = await supabase.rpc("admin_set_room_ban", { p_user_id: user.id, p_banned_until: until });
    setBusy(null);
    if (error) return note({ kind: "err", text: errMsg(error) });
    note({ kind: "ok", text: isBanned ? `Unbanned ${user.name || "user"}.` : `Banned ${user.name || "user"} for 7 days.` });
    await load(true);
  }

  async function copyUserId(id: string) {
    try { await navigator.clipboard.writeText(id); setCopiedId(id); window.setTimeout(() => setCopiedId(null), 1600); } catch { setCopiedId(null); }
  }

  const themeOptions = groupThemes.map((t) => ({ value: t.id, label: t.name + (t.is_active ? "" : " (off)") }));
  const navItems: { id: Tab; label: string; count?: number }[] = [
    { id: "overview", label: "Overview" },
    { id: "themes", label: "Themes", count: themes.length },
    { id: "rooms", label: "Rooms", count: groups.length },
    { id: "moderation", label: "Moderation", count: reports.length || undefined },
    { id: "users", label: "Users", count: users.length },
  ];

  return (
    <div className="adm-shell">
      {/* Left Sidebar */}
      <aside className="adm-sidebar">
        <div className="adm-brand">
          <span className="adm-mark" aria-hidden="true">SP</span>
          <div>
            <strong>Same Page</strong>
            <small>Admin</small>
          </div>
        </div>

        <nav className="adm-nav" aria-label="Admin navigation">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`adm-nav-item ${tab === item.id ? "is-active" : ""}`}
              onClick={() => setTab(item.id)}
              aria-current={tab === item.id ? "page" : undefined}
            >
              <span>{item.label}</span>
              {typeof item.count === "number" ? <i>{item.count}</i> : null}
            </button>
          ))}
        </nav>

        <div className="adm-side-foot">
          <span className="adm-email" title={sessionEmail ?? undefined}>{sessionEmail ?? "Admin"}</span>
          <div className="adm-side-links">
            <Link href="/">Live site &#8599;</Link>
            <button type="button" onClick={() => void signOutAdmin()}>Sign out</button>
          </div>
        </div>
      </aside>

      {/* Main Workspace */}
      <main className="adm-main">
        <header className="adm-head">
          <div>
            <h1>{TAB_META[tab].title}</h1>
            <p>{TAB_META[tab].desc}</p>
          </div>
          <div className="adm-head-actions">
            {tab === "themes" ? (
              <button type="button" className="admin-btn admin-btn-small" onClick={() => setShowThemeForm((v) => !v)}>
                {showThemeForm ? "Close" : "+ New theme"}
              </button>
            ) : null}
            {tab === "rooms" ? (
              <button type="button" className="admin-btn admin-btn-small" onClick={() => setShowRoomForm((v) => !v)}>
                {showRoomForm ? "Close" : "+ New room"}
              </button>
            ) : null}
            <button type="button" className="admin-btn admin-btn-ghost admin-btn-small" onClick={() => void syncCuratedRooms()} disabled={loading || busy === "sync-curated"}>
              {busy === "sync-curated" ? "Syncing..." : "Sync rooms"}
            </button>
            <button type="button" className="admin-btn admin-btn-ghost admin-btn-small" onClick={() => void load(true)} disabled={loading || refreshing}>
              {refreshing ? "..." : "Refresh"}
            </button>
          </div>
        </header>

        {notice ? (
          <div className={`adm-toast ${notice.kind === "err" ? "is-err" : "is-ok"}`} role="status">
            <span>{notice.text}</span>
            <button type="button" onClick={() => setNotice(null)} aria-label="Dismiss">&times;</button>
          </div>
        ) : null}

        {/* OVERVIEW */}
        {tab === "overview" ? (
          <div className="adm-stack">
            <section className="adm-kpi-grid" aria-label="Key metrics">
              <div className="adm-kpi"><span>Active themes</span><strong>{loading ? "—" : stats.activeThemes}</strong><small>{stats.oneToOne} 1-on-1 · {stats.total} total</small></div>
              <div className="adm-kpi"><span>Group capacity</span><strong>{loading ? "—" : stats.totalSeats}</strong><small>{stats.totalShards} shards across {stats.activeRooms} rooms</small></div>
              <div className="adm-kpi"><span>Users</span><strong>{loading ? "—" : stats.users}</strong><small>{stats.banned} active ban{stats.banned === 1 ? "" : "s"}</small></div>
              <div className="adm-kpi"><span>Reports</span><strong>{loading || reportsUnavailable ? "—" : stats.reports}</strong><small>{reportsUnavailable ? "Check RLS" : "In queue"}</small></div>
            </section>

            <div className="adm-split">
              <section className="adm-panel">
                <div className="adm-panel-head"><h2>Room capacity</h2><button type="button" className="adm-text-btn" onClick={() => setTab("rooms")}>Manage &rarr;</button></div>
                {groups.length === 0 ? <p className="adm-empty">No group rooms yet. Click Sync rooms above.</p> : (
                  <div className="adm-bars">
                    {groups.map((g) => {
                      const qty = Math.max(1, g.room_quantity ?? 1);
                      const total = g.user_limit * qty;
                      const pct = Math.max(5, Math.round((total / maxRoomSeats) * 100));
                      return (
                        <div key={g.id} className="adm-bar-row">
                          <div className="adm-bar-top"><span>{g.name}</span><small>{qty} × {g.user_limit} = {total}</small></div>
                          <div className="adm-bar-track"><span className={g.is_active ? "" : "is-off"} style={{ width: `${pct}%` }} /></div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              <section className="adm-panel">
                <div className="adm-panel-head"><h2>Health</h2></div>
                <ul className="adm-health">
                  <li><span>Supabase</span><em className="is-ok">Connected</em></li>
                  <li><span>Sharding</span><em className={shardingReady ? "is-ok" : "is-warn"}>{shardingReady ? "Ready" : "Migrate"}</em></li>
                  <li><span>Reports RLS</span><em className={!reportsUnavailable ? "is-ok" : "is-warn"}>{!reportsUnavailable ? "Ready" : "Check"}</em></li>
                  <li><span>1:1 themes</span><em className="is-ok">{stats.oneToOne} live</em></li>
                </ul>
              </section>
            </div>
          </div>
        ) : null}

        {/* THEMES */}
        {tab === "themes" ? (
          <div className="adm-stack">
            {showThemeForm ? (
              <section className="adm-panel adm-drawer">
                <h2>New theme</h2>
                <div className="adm-form-grid">
                  <label className="admin-field"><span>Name</span><input value={name} onChange={(e) => setName(e.target.value)} placeholder="Late night talks" /></label>
                  <label className="admin-field"><span>Tagline</span><input value={tagline} onChange={(e) => setTagline(e.target.value)} placeholder="Short vibe line" /></label>
                  <div className="admin-field"><span>Type</span><AdminSelect value={kind} options={KIND_OPTIONS} onChange={setKind} ariaLabel="Theme type" /></div>
                  <label className="admin-field"><span>Seat limit</span><input type="number" min={LIMIT_MIN} max={LIMIT_MAX} value={limit} onChange={(e) => setLimit(clampLimit(Number(e.target.value || LIMIT_MIN)))} /></label>
                </div>
                <div className="adm-icon-upload-row">
                  <div className="adm-icon-preview">
                    {themeIconUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={themeIconUrl} alt="" />
                    ) : (
                      <span>{icon || "✦"}</span>
                    )}
                  </div>
                  <label className="adm-upload-btn">
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/svg+xml"
                      hidden
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        const url = await uploadIconFile(f, "theme");
                        if (url) setThemeIconUrl(url);
                        e.target.value = "";
                      }}
                    />
                    {busy === "upload-theme" ? "Uploading..." : themeIconUrl ? "Change icon image" : "Upload icon image"}
                  </label>
                  {themeIconUrl ? <button type="button" className="adm-act" onClick={() => setThemeIconUrl(null)}>Remove</button> : null}
                  <span className="adm-sub">PNG, JPG, WebP, or SVG · max 2 MB</span>
                </div>
                <div className="adm-drawer-foot">
                  <div className="admin-preset-row">
                    {THEME_PRESETS.map((p) => (
                      <button key={p.label} type="button" className={`admin-preset ${accent === p.accent ? "is-active" : ""}`} onClick={() => { setAccent(p.accent); setAccentSoft(p.soft); setIcon(p.icon); }}>
                        <span className="admin-preset-swatch" style={{ background: `linear-gradient(135deg, ${p.accent}, ${p.soft})` }} />
                        <span>{p.label}</span>
                      </button>
                    ))}
                  </div>
                  <button className="admin-btn admin-btn-small" type="button" disabled={busy === "create-theme" || !name.trim()} onClick={() => void createTheme()}>{busy === "create-theme" ? "Creating..." : "Create theme"}</button>
                </div>
              </section>
            ) : null}

            <section className="adm-panel">
              <div className="adm-toolbar">
                <input className="adm-search" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search themes..." />
                <div className="adm-filter-box"><AdminSelect value={kindFilter} options={FILTER_OPTIONS} onChange={setKindFilter} ariaLabel="Filter themes" /></div>
              </div>
              {loading ? <p className="adm-empty">Loading...</p> : filteredThemes.length === 0 ? <p className="adm-empty">No themes found.</p> : (
                <div className="adm-list">
                  {filteredThemes.map((t) => (
                    <div key={t.id} className="adm-row">
                      <label className="adm-row-icon adm-row-icon-upload" style={{ color: t.accent_color || "#ff7fc4", borderColor: `${t.accent_color || "#ff7fc4"}44` }} title="Click to upload icon image">
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp,image/svg+xml"
                          hidden
                          onChange={async (e) => {
                            const f = e.target.files?.[0];
                            if (!f) return;
                            const url = await uploadIconFile(f, `theme-${t.id}`);
                            if (url) setThemes((cur) => cur.map((x) => x.id === t.id ? { ...x, icon_url: url } : x));
                            e.target.value = "";
                          }}
                        />
                        {t.icon_url ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={t.icon_url} alt="" />
                        ) : (t.icon || "✦")}
                      </label>
                      <div className="adm-row-main">
                        <input className="adm-inline-title" value={t.name} onChange={(e) => setThemes((cur) => cur.map((x) => x.id === t.id ? { ...x, name: e.target.value } : x))} />
                        <span className="adm-sub">{kindLabel(t.kind)} · {t.kind === "group" ? `${roomsByTheme.get(t.id) ?? 0} rooms` : "1:1 queue"} · {t.user_limit} seats</span>
                      </div>
                      <div className="adm-row-actions">
                        <button type="button" className={`adm-status ${t.is_active ? "is-on" : ""}`} onClick={() => setThemes((cur) => cur.map((x) => x.id === t.id ? { ...x, is_active: !x.is_active } : x))}>{t.is_active ? "Active" : "Off"}</button>
                        <button type="button" className="adm-act" disabled={busy === `theme-${t.id}`} onClick={() => void saveTheme(t)}>Save</button>
                        <button type="button" className="adm-act is-del" disabled={busy === `del-theme-${t.id}`} onClick={() => void deleteTheme(t)}>Delete</button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        ) : null}

        {/* ROOMS */}
        {tab === "rooms" ? (
          <div className="adm-stack">
            {showRoomForm ? (
              <section className="adm-panel adm-drawer">
                <h2>New group room</h2>
                <div className="adm-form-grid">
                  <label className="admin-field"><span>Name</span><input value={roomName} onChange={(e) => setRoomName(e.target.value)} placeholder="Night owls" /></label>
                  <div className="admin-field"><span>Theme</span>{themeOptions.length ? <AdminSelect value={roomThemeId} options={themeOptions} onChange={setRoomThemeId} ariaLabel="Room theme" /> : <span className="adm-sub">Create a group theme first.</span>}</div>
                  <label className="admin-field"><span>Seats / shard</span><input type="number" min={LIMIT_MIN} max={LIMIT_MAX} value={roomLimit} onChange={(e) => setRoomLimit(clampLimit(Number(e.target.value || LIMIT_MIN)))} /></label>
                  <label className="admin-field"><span>Quantity (shards)</span><input type="number" min={1} max={200} value={roomQuantity} onChange={(e) => setRoomQuantity(Math.min(200, Math.max(1, Math.round(Number(e.target.value || 1)))))} /></label>
                </div>
                <div className="adm-icon-upload-row">
                  <div className="adm-icon-preview">
                    {roomIconUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={roomIconUrl} alt="" />
                    ) : (
                      <span>◐</span>
                    )}
                  </div>
                  <label className="adm-upload-btn">
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/svg+xml"
                      hidden
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        const url = await uploadIconFile(f, "room");
                        if (url) setRoomIconUrl(url);
                        e.target.value = "";
                      }}
                    />
                    {busy === "upload-room" ? "Uploading..." : roomIconUrl ? "Change icon image" : "Upload icon image"}
                  </label>
                  {roomIconUrl ? <button type="button" className="adm-act" onClick={() => setRoomIconUrl(null)}>Remove</button> : null}
                  <span className="adm-sub">PNG, JPG, WebP, or SVG · max 2 MB</span>
                </div>
                <div className="adm-drawer-foot">
                  <span className="adm-sub">Total capacity: <strong>{clampLimit(roomLimit) * Math.max(1, roomQuantity)}</strong> concurrent seats</span>
                  <button className="admin-btn admin-btn-small" type="button" disabled={busy === "create-room" || !roomName.trim() || !roomThemeId} onClick={() => void createGroupRoom()}>Create room</button>
                </div>
              </section>
            ) : null}

            <section className="adm-panel">
              {loading ? <p className="adm-empty">Loading...</p> : groups.length === 0 ? <p className="adm-empty">No group rooms yet. Click Sync rooms.</p> : (
                <div className="adm-list">
                  {groups.map((g) => {
                    const qty = Math.max(1, g.room_quantity ?? 1);
                    return (
                      <div key={g.id} className="adm-row">
                        <label className="adm-row-icon adm-row-icon-upload" title="Click to upload room icon image">
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp,image/svg+xml"
                            hidden
                            onChange={async (e) => {
                              const f = e.target.files?.[0];
                              if (!f) return;
                              const url = await uploadIconFile(f, `room-${g.id}`);
                              if (url) setGroups((cur) => cur.map((x) => x.id === g.id ? { ...x, icon_url: url } : x));
                              e.target.value = "";
                            }}
                          />
                          {g.icon_url ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={g.icon_url} alt="" />
                          ) : (themes.find((x) => x.id === g.theme_id)?.icon || "◐")}
                        </label>
                        <div className="adm-row-main">
                          <input className="adm-inline-title" value={g.name} onChange={(e) => setGroups((cur) => cur.map((x) => x.id === g.id ? { ...x, name: e.target.value } : x))} />
                          <span className="adm-sub">{themes.find((x) => x.id === g.theme_id)?.name ?? "Group"} · {qty * g.user_limit} total seats</span>
                        </div>
                        <div className="adm-num-pair">
                          <label title="Seats per shard"><span>Seats</span><input type="number" min={LIMIT_MIN} max={LIMIT_MAX} value={g.user_limit} onChange={(e) => setGroups((cur) => cur.map((x) => x.id === g.id ? { ...x, user_limit: clampLimit(Number(e.target.value || LIMIT_MIN)) } : x))} /></label>
                          <label title="Shard quantity"><span>Qty</span><input type="number" min={1} max={200} value={qty} onChange={(e) => setGroups((cur) => cur.map((x) => x.id === g.id ? { ...x, room_quantity: Math.min(200, Math.max(1, Math.round(Number(e.target.value || 1)))) } : x))} /></label>
                        </div>
                        <div className="adm-row-actions">
                          <button type="button" className={`adm-status ${g.is_active ? "is-on" : ""}`} onClick={() => setGroups((cur) => cur.map((x) => x.id === g.id ? { ...x, is_active: !x.is_active } : x))}>{g.is_active ? "Active" : "Off"}</button>
                          <button type="button" className="adm-act" disabled={busy === `group-${g.id}`} onClick={() => void saveGroupRoom({ ...g, room_quantity: Math.min(200, qty + 1) })}>+1</button>
                          <button type="button" className="adm-act" disabled={busy === `group-${g.id}`} onClick={() => void saveGroupRoom(g)}>Save</button>
                          <button type="button" className="adm-act is-del" disabled={busy === `del-group-${g.id}`} onClick={() => void deleteGroupRoom(g)}>Del</button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        ) : null}

        {/* MODERATION */}
        {tab === "moderation" ? (
          <section className="adm-panel">
            <div className="adm-toolbar">
              <input className="adm-search" type="search" value={reportQuery} onChange={(e) => setReportQuery(e.target.value)} placeholder="Search reason or note..." />
            </div>
            {loading ? <p className="adm-empty">Loading...</p> : reportsUnavailable ? (
              <p className="adm-empty">Reports table isn’t accessible under current RLS policies.</p>
            ) : filteredReports.length === 0 ? (
              <p className="adm-empty">No reports — rooms are calm.</p>
            ) : (
              <div className="adm-list">
                {filteredReports.map((r) => (
                  <div key={r.id} className="adm-row">
                    <div className="adm-row-main">
                      <strong>{r.reason}</strong>
                      <span className="adm-sub">{r.note || "No note provided"}</span>
                    </div>
                    <span className="adm-sub">{r.phase || "room"} · {r.created_at ? new Date(r.created_at).toLocaleDateString() : "Recent"}</span>
                  </div>
                ))}
              </div>
            )}
          </section>
        ) : null}

        {/* USERS */}
        {tab === "users" ? (
          <section className="adm-panel">
            <div className="adm-toolbar">
              <input className="adm-search" type="search" value={userQuery} onChange={(e) => setUserQuery(e.target.value)} placeholder="Search name or email..." />
              <div className="admin-chip-group" role="group" aria-label="Filter users">
                {(["all", "admins", "users", "banned"] as UserFilter[]).map((f) => (
                  <button key={f} type="button" className={`admin-chip-btn ${userFilter === f ? "is-active" : ""}`} onClick={() => setUserFilter(f)}>
                    {f[0].toUpperCase() + f.slice(1)}
                  </button>
                ))}
              </div>
            </div>
            {loading ? <p className="adm-empty">Loading...</p> : filteredUsers.length === 0 ? <p className="adm-empty">No matching users.</p> : (
              <div className="adm-list">
                {filteredUsers.map((u) => {
                  const banned = !!(u.room_banned_until && Date.parse(u.room_banned_until) > Date.now());
                  return (
                    <div key={u.id} className="adm-row">
                      <div className="adm-row-main">
                        <strong>{u.name || "Unnamed user"}</strong>
                        <span className="adm-sub">{u.email || u.id}</span>
                      </div>
                      <span className={`adm-status ${u.is_admin ? "is-on" : ""}`}>{u.is_admin ? "Admin" : "User"}</span>
                      <div className="adm-row-actions">
                        <span className={`adm-sub ${banned ? "is-err" : ""}`}>{bannedLabel(u.room_banned_until)}</span>
                        <button type="button" className="adm-act" onClick={() => void copyUserId(u.id)}>{copiedId === u.id ? "Copied" : "ID"}</button>
                        {!u.is_admin ? (
                          <button type="button" className={`adm-act ${banned ? "" : "is-del"}`} disabled={busy === `user-${u.id}`} onClick={() => void toggleBan(u)}>
                            {banned ? "Unban" : "Ban 7d"}
                          </button>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        ) : null}
      </main>
    </div>
  );
}
