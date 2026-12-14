"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FeatureShowcase } from "@/website/components/feature-showcase";
import CorollaGleam from "@/website/components/originkit/ui/corolla-gleam";
import { AnimatedSwitch } from "@/website/components/ui/animated-switch";
import { fetchServerDoor, readPreviewDoor, type ClockReading } from "@/lib/clock";
import { getPartnerById } from "@/lib/sample";
import { useStore } from "@/lib/store";
import { formatLead } from "@/lib/time";
import type { RoomMode } from "@/lib/types";

function useServerDoor() {
  const [door, setDoor] = useState<ClockReading>(() => readPreviewDoor());
  useEffect(() => {
    let active = true;
    const sync = async () => {
      const next = await fetchServerDoor();
      if (active) setDoor(next);
    };
    void sync();
    const id = window.setInterval(() => void sync(), 15000);
    const onFocus = () => void sync();
    window.addEventListener("focus", onFocus);
    return () => { active = false; window.clearInterval(id); window.removeEventListener("focus", onFocus); };
  }, []);
  return door;
}

function ArrowIcon() { return (<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.75 12h14.5M13 5.75 19.25 12 13 18.25" /></svg>); }

type ThemeOption = { id: string; name: string; user_limit: number; tagline?: string | null; icon?: string | null; icon_url?: string | null; accent_color?: string | null; accent_soft?: string | null };

export function TonightScreen() {
  const router = useRouter();
  const door = useServerDoor();
  const { state, joinQueue, resetNight, setDoorOverride } = useStore();
  const { profile, night, doorOverride } = state;
  const [selectedMode, setSelectedMode] = useState<RoomMode>(night.mode ?? "text");
  const [themes, setThemes] = useState<ThemeOption[]>([]);
  const [themeId, setThemeId] = useState<string>("");
  const [roomMenuOpen, setRoomMenuOpen] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);
  const [revealStage, setRevealStage] = useState<"logo" | "expand" | "ready">("logo");
  const heroRef = useRef<HTMLElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    void import("@/lib/supabase/client").then(async ({ createClient }) => {
      const supabase = createClient(); if (!supabase) return;
      let res = await supabase.from("room_themes").select("id,name,user_limit,tagline,icon,icon_url,accent_color,accent_soft").eq("kind", "blind_date_1to1").eq("is_active", true).order("created_at", { ascending: true });
      if (res.error) res = await supabase.from("room_themes").select("id,name,user_limit,tagline,icon,accent_color,accent_soft").eq("kind", "blind_date_1to1").eq("is_active", true).order("created_at", { ascending: true }) as typeof res;
      if (res.error) res = await supabase.from("room_themes").select("id,name,user_limit").eq("kind", "blind_date_1to1").eq("is_active", true).order("created_at", { ascending: true }) as typeof res;
      if (!active) return;
      const list = ((res.data as unknown as ThemeOption[] | null) ?? []);
      setThemes(list);
      if (list[0]) setThemeId((cur) => cur || list[0].id);
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!roomMenuOpen) return;
    const onDoc = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setRoomMenuOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [roomMenuOpen]);

  const phase = night.phase;
  const activePartner = getPartnerById(night.partnerId);
  const doorOpen = door.open || doorOverride === "open";
  const selectedTheme = themes.find((t) => t.id === themeId) ?? themes[0] ?? null;

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setRevealStage("ready"); return; }
    const t1 = window.setTimeout(() => setRevealStage("expand"), 480);
    const t2 = window.setTimeout(() => setRevealStage("ready"), 1180);
    return () => { window.clearTimeout(t1); window.clearTimeout(t2); };
  }, []);

  useEffect(() => {
    const node = heroRef.current; if (!node) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { node.style.setProperty("--hero-scroll", "0"); return; }
    let rafId = 0;
    const update = () => { rafId = 0; const h = Math.max(node.offsetHeight, 1); const progress = Math.min(1, Math.max(0, window.scrollY / (h * 0.85))); node.style.setProperty("--hero-scroll", progress.toFixed(4)); };
    const onScroll = () => { if (!rafId) rafId = window.requestAnimationFrame(update); };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => { if (rafId) window.cancelAnimationFrame(rafId); window.removeEventListener("scroll", onScroll); window.removeEventListener("resize", onScroll); };
  }, []);

  async function enter() {
    setJoinError(null);
    if (!profile) { router.push(`/onboarding?next=waiting&mode=${selectedMode}`); return; }
    const theme = themes.find((t) => t.id === themeId);
    const err = await joinQueue({ mode: selectedMode, themeId: theme?.id ?? null, themeTitle: theme?.name ?? "Tonight" });
    if (err) { setJoinError(err); return; }
    router.push("/waiting");
  }

  return (
    <>
      <div className="hero-reveal-shell" data-stage={revealStage}>
        {revealStage !== "ready" ? (
          <div className="hero-logo-intro" aria-hidden="true">
            <div className="hero-logo-badge"><Image src="/brand/same-page-mark.svg" width={42} height={42} alt="" priority /><span>Same Page</span></div>
          </div>
        ) : null}

        <section ref={heroRef} className="portal-hero portal-fullbleed portal-eclipse-sticky hero-expanding-frame" aria-labelledby="tonight-title">
          <div className="portal-half-backdrop">
            <CorollaGleam background="transparent" cool="#727fff" warm="#ff7fc4" scale={112} speed={42} spin={9} hover={115} breathe={52} style={{ width: "100%", height: "100%", aspectRatio: "auto" }} />
            <div className="portal-horizon-mask" aria-hidden="true" />
            <div className="portal-film-grain" aria-hidden="true" />
          </div>

          <div className="portal-editorial-grid portal-editorial-clean">
            <div className="portal-zone-headline">
              <h1 id="tonight-title" className="portal-editorial-title">
                <span className="text-reveal-mask"><span className="text-reveal-word text-word-1">Seven</span> <span className="text-reveal-word text-word-2">minutes.</span></span>
                <span className="text-reveal-mask portal-title-indent"><span className="text-reveal-word text-word-3 text-reveal-shimmer">Two</span> <span className="text-reveal-word text-word-4 text-reveal-shimmer">strangers.</span></span>
              </h1>
              <p className="portal-pitch-copy text-reveal-sub">Anonymous text or veiled video at 9:00 PM IST. Names and profiles unlock only <span className="hero-highlight-underline">when you both say yes.</span></p>
              {phase === "waiting" ? <p className="phase-note" aria-live="polite">You&rsquo;re in the queue.</p> : null}
              {phase === "room" ? <p className="phase-note">Your seven-minute room is live.</p> : null}
              {phase === "reveal" ? <p className="phase-note">Your private decision is ready.</p> : null}
              {phase === "matched" ? <p className="phase-note">You both chose to reveal.</p> : null}
              {phase === "closed" ? <p className="phase-note">Tonight is closed. No name was revealed{night.reported ? "; report recorded." : "."}</p> : null}
            </div>

            <aside className="portal-zone-clock portal-clock-minimal" aria-label="Tonight's 9 PM IST schedule">
              <p className="portal-clock-num">9:00</p>
              <div className="portal-clock-meta"><strong>PM · IST</strong><span>{doorOpen ? (door.open ? "Room is open" : "Simulated 9 PM") : `${formatLead(door.untilNine)} left`}</span></div>
              <label className="switch-row-label" htmlFor="sim-9pm-switch">
                <span>{doorOverride === "open" ? "Live clock" : "Simulate 9 PM"}</span>
                <AnimatedSwitch id="sim-9pm-switch" size="sm" checked={doorOverride === "open"} onCheckedChange={(checked) => setDoorOverride(checked ? "open" : "auto")} ariaLabel="Simulate 9 PM door open" onIcon="●" offIcon="○" />
              </label>
            </aside>

            <div className="portal-zone-dock">
              {phase === "idle" ? (
                <>
                  <span className="meta portal-dock-label">Choose a room</span>
                  {themes.length > 0 ? (
                    themes.length > 3 ? (
                      <div className="hero-room-select" ref={menuRef}>
                        <button
                          type="button"
                          className="hero-room-trigger"
                          aria-expanded={roomMenuOpen}
                          aria-haspopup="listbox"
                          onClick={() => setRoomMenuOpen((v) => !v)}
                        >
                          <span className="hero-room-trigger-main">
                            <span className="hero-room-icon-box" style={{ color: selectedTheme?.accent_color || "#ff7fc4" }}>
                              {selectedTheme?.icon_url ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img src={selectedTheme.icon_url} alt="" className="theme-pick-img" />
                              ) : (
                                selectedTheme?.icon || "◐"
                              )}
                            </span>
                            <span className="hero-room-name">{selectedTheme?.name ?? "Select a room"}</span>
                          </span>
                          <span className="hero-room-caret" aria-hidden="true">{roomMenuOpen ? "▴" : "▾"}</span>
                        </button>
                        {roomMenuOpen ? (
                          <div className="hero-room-menu" role="listbox" aria-label="Choose a room">
                            {themes.map((t) => {
                              const active = (selectedTheme?.id ?? "") === t.id;
                              return (
                                <button
                                  key={t.id}
                                  type="button"
                                  role="option"
                                  aria-selected={active}
                                  className={`hero-room-option ${active ? "is-active" : ""}`}
                                  onClick={() => { setThemeId(t.id); setRoomMenuOpen(false); }}
                                >
                                  <span className="hero-room-icon-box" style={{ color: t.accent_color || "#ff7fc4" }}>
                                    {t.icon_url ? (
                                      // eslint-disable-next-line @next/next/no-img-element
                                      <img src={t.icon_url} alt="" className="theme-pick-img" />
                                    ) : (
                                      t.icon || "◐"
                                    )}
                                  </span>
                                  <span>{t.name}</span>
                                </button>
                              );
                            })}
                          </div>
                        ) : null}
                      </div>
                    ) : (
                      <div className="theme-pick-row hero-theme-compact-row" role="radiogroup" aria-label="Choose a room">
                        {themes.map((t) => {
                          const active = (selectedTheme?.id ?? "") === t.id;
                          return (
                            <button
                              key={t.id}
                              type="button"
                              role="radio"
                              aria-checked={active}
                              className={`theme-pick theme-pick-compact ${active ? "is-active" : ""}`}
                              style={{ ["--t-accent" as string]: t.accent_color || "#e7b56f", ["--t-soft" as string]: t.accent_soft || "#8fd3d8" }}
                              onClick={() => setThemeId(t.id)}
                            >
                              <span className="hero-room-icon-box" style={{ color: t.accent_color || "#ff7fc4" }}>
                                {t.icon_url ? (
                                  // eslint-disable-next-line @next/next/no-img-element
                                  <img src={t.icon_url} alt="" className="theme-pick-img" />
                                ) : (
                                  t.icon || "◐"
                                )}
                              </span>
                              <span className="theme-pick-name">{t.name}</span>
                            </button>
                          );
                        })}
                      </div>
                    )
                  ) : null}
                  {joinError ? <p className="field-error" role="alert">{joinError}</p> : null}
                  <div className="portal-segment" role="group" aria-label="Choose room mode">
                    <button type="button" className="portal-segment-btn" aria-pressed={selectedMode === "text"} onClick={() => setSelectedMode("text")}>Anonymous text</button>
                    <button type="button" className="portal-segment-btn" aria-pressed={selectedMode === "video"} onClick={() => setSelectedMode("video")}>Veiled video</button>
                  </div>
                </>
              ) : null}

              <div className="portal-dock-actions">
                {phase === "idle" ? (
                  <>
                    <button className="btn portal-cta" type="button" onClick={enter}><span>{profile ? (selectedMode === "video" ? "Enter veiled video" : "Enter text room") : "Build your profile"}</span><span className="btn-arrow"><ArrowIcon /></span></button>
                    <Link className="btn-ghost portal-cta-secondary" href="/instant">Instant chat (no login)</Link>
                  </>
                ) : null}
                {phase === "waiting" ? <Link className="btn portal-cta" href="/waiting"><span>Return to queue</span><span className="btn-arrow"><ArrowIcon /></span></Link> : null}
                {phase === "room" ? <Link className="btn portal-cta" href="/room"><span>Return to room</span><span className="btn-arrow"><ArrowIcon /></span></Link> : null}
                {phase === "reveal" ? <Link className="btn btn-accent portal-cta" href="/reveal"><span>Make your decision</span><span className="btn-arrow"><ArrowIcon /></span></Link> : null}
                {phase === "matched" ? <Link className="btn btn-accent portal-cta" href={`/matches/${activePartner.id}`}><span>Open match chat</span><span className="btn-arrow"><ArrowIcon /></span></Link> : null}
                {phase !== "idle" ? <button className="btn-ghost" type="button" onClick={resetNight}>Reset tonight</button> : null}
              </div>
            </div>
          </div>
        </section>
      </div>

      <div className="portal-curtain"><div className="portal-curtain-inner"><FeatureShowcase /></div></div>
    </>
  );
}
