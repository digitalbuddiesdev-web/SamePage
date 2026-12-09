"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FeatureShowcase } from "@/components/feature-showcase";
import CorollaGleam from "@/components/originkit/ui/corolla-gleam";
import { AnimatedSwitch } from "@/components/ui/animated-switch";
import { fetchServerDoor, readPreviewDoor, type ClockReading } from "@/lib/clock";
import { getPartnerById } from "@/lib/sample";
import { useStore } from "@/lib/store";
import { ageFromIso, formatLead } from "@/lib/time";
import type { Profile, RoomMode } from "@/lib/types";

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
    return () => {
      active = false;
      window.clearInterval(id);
      window.removeEventListener("focus", onFocus);
    };
  }, []);
  return door;
}

function initials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");
}

function ArrowIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4.75 12h14.5M13 5.75 19.25 12 13 18.25" />
    </svg>
  );
}

export function TonightScreen() {
  const router = useRouter();
  const door = useServerDoor();
  const { state, joinQueue, resetNight, setDoorOverride, setDemoMode, saveProfile } = useStore();
  const { profile, night, doorOverride } = state;
  const [selectedMode, setSelectedMode] = useState<RoomMode>(night.mode ?? "text");
  const [revealStage, setRevealStage] = useState<"logo" | "expand" | "ready">("logo");
  const heroRef = useRef<HTMLElement>(null);

  const phase = night.phase;
  const activePartner = getPartnerById(night.partnerId);
  const doorOpen = state.demoMode || door.open || doorOverride === "open";

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setRevealStage("ready");
      return;
    }
    const t1 = window.setTimeout(() => setRevealStage("expand"), 480);
    const t2 = window.setTimeout(() => setRevealStage("ready"), 1180);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, []);

  useEffect(() => {
    const node = heroRef.current;
    if (!node) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      node.style.setProperty("--hero-scroll", "0");
      return;
    }
    let rafId = 0;
    const update = () => {
      rafId = 0;
      const h = Math.max(node.offsetHeight, 1);
      const progress = Math.min(1, Math.max(0, window.scrollY / (h * 0.85)));
      node.style.setProperty("--hero-scroll", progress.toFixed(4));
    };
    const onScroll = () => {
      if (!rafId) rafId = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  function enter() {
    if (!profile) {
      if (state.demoMode) {
        saveProfile({
          name: "Demo Guest",
          email: "",
          dateOfBirth: "1998-06-15",
          gender: "Woman",
          seeking: ["Man", "Woman", "Nonbinary"],
          ageMin: 21,
          ageMax: 40,
          intention: "Friendship first",
          city: "Bengaluru",
          interests: ["Coffee", "Music", "Travel"],
          bio: "Here to see how Same Page feels.",
          photos: [],
          wavelength: { deck: {}, scenarios: {}, dailyQuestion: "" },
        });
      } else {
        router.push(`/onboarding?next=waiting&mode=${selectedMode}`);
        return;
      }
    }
    joinQueue(selectedMode);
    router.push("/waiting");
  }

  return (
    <>
      {/* Short Logo Stamp -> Expanding Frame Hero Reveal */}
      <div className="hero-reveal-shell" data-stage={revealStage}>
        {revealStage !== "ready" ? (
          <div className="hero-logo-intro" aria-hidden="true">
            <div className="hero-logo-badge">
              <Image src="/brand/same-page-mark.svg" width={42} height={42} alt="" priority />
              <span>Same Page</span>
            </div>
          </div>
        ) : null}

        <section
          ref={heroRef}
          className="portal-hero portal-fullbleed portal-eclipse-sticky hero-expanding-frame"
          aria-labelledby="tonight-title"
        >
          <div className="portal-half-backdrop">
            <CorollaGleam
              background="transparent"
              cool="#727fff"
              warm="#ff7fc4"
              scale={112}
              speed={42}
              spin={9}
              hover={115}
              breathe={52}
              style={{ width: "100%", height: "100%", aspectRatio: "auto" }}
            />
            <div className="portal-horizon-mask" aria-hidden="true" />
          </div>

          <div className="portal-editorial-grid portal-editorial-clean">
            {/* Top-Left: Headline + Subtitle Grouped in Cleanest High-Contrast Zone */}
            <div className="portal-zone-headline">
              <h1 id="tonight-title" className="portal-editorial-title">
                <span className="text-reveal-mask">
                  <span className="text-reveal-word text-word-1">Seven</span>{" "}
                  <span className="text-reveal-word text-word-2">minutes.</span>
                </span>
                <span className="text-reveal-mask portal-title-indent">
                  <span className="text-reveal-word text-word-3 text-reveal-shimmer">Two</span>{" "}
                  <span className="text-reveal-word text-word-4 text-reveal-shimmer">strangers.</span>
                </span>
              </h1>
              <p className="portal-pitch-copy text-reveal-sub">
                Anonymous text or veiled video at 9:00 PM IST. Names and profiles unlock only{" "}
                <span className="hero-highlight-underline">when you both say yes.</span>
              </p>
              {state.demoMode ? <p className="phase-note">Demo mode is on — the room uses a stand-in persona for showcase.</p> : null}
              {phase === "waiting" ? <p className="phase-note" aria-live="polite">You’re in the queue.</p> : null}
              {phase === "room" ? <p className="phase-note">Your seven-minute room is live.</p> : null}
              {phase === "reveal" ? <p className="phase-note">Your private decision is ready.</p> : null}
              {phase === "matched" ? <p className="phase-note">You both chose to reveal.</p> : null}
              {phase === "closed" ? (
                <p className="phase-note">
                  Tonight is closed. No name was revealed{night.reported ? "; report recorded." : "."}
                </p>
              ) : null}
            </div>

            {/* Top-Right: Minimal Floating Ritual Clock */}
            <aside className="portal-zone-clock portal-clock-minimal" aria-label="Tonight's 9 PM IST schedule">
              <p className="portal-clock-num">9:00</p>
              <div className="portal-clock-meta">
                <strong>PM · IST</strong>
                <span>
                  {doorOpen
                    ? door.open
                      ? "Room is open"
                      : "Simulated 9 PM"
                    : `${formatLead(door.untilNine)} left`}
                </span>
              </div>
              <label className="switch-row-label" htmlFor="sim-9pm-switch">
                <span>{doorOverride === "open" ? "Live clock" : "Simulate 9 PM"}</span>
                <AnimatedSwitch
                  id="sim-9pm-switch"
                  size="sm"
                  checked={doorOverride === "open"}
                  onCheckedChange={(checked) => setDoorOverride(checked ? "open" : "auto")}
                  ariaLabel="Simulate 9 PM door open"
                  onIcon="✦"
                  offIcon="•"
                />
              </label>
              <label className="switch-row-label" htmlFor="demo-mode-switch">
                <span>{state.demoMode ? "Demo mode on" : "Demo mode"}</span>
                <AnimatedSwitch
                  id="demo-mode-switch"
                  size="sm"
                  checked={state.demoMode}
                  onCheckedChange={setDemoMode}
                  ariaLabel="Enable demo mode"
                  onIcon="?"
                  offIcon=""
                />
              </label>
            </aside>

            {/* Bottom-Right: Decluttered Glass Action Dock (Bottom-Left Left Clear for Ring!) */}
            <div className="portal-zone-dock">
              {phase === "idle" ? (
                <div className="portal-segment" role="group" aria-label="Choose room mode">
                  <button
                    type="button"
                    className="portal-segment-btn"
                    aria-pressed={selectedMode === "text"}
                    onClick={() => setSelectedMode("text")}
                  >
                    Anonymous text
                  </button>
                  <button
                    type="button"
                    className="portal-segment-btn"
                    aria-pressed={selectedMode === "video"}
                    onClick={() => setSelectedMode("video")}
                  >
                    Veiled video
                  </button>
                </div>
              ) : null}

              <div className="portal-dock-actions">
                {phase === "idle" ? (
                  <>
                    <button className="btn portal-cta" type="button" onClick={enter}>
                      <span>
                        {profile
                          ? selectedMode === "video"
                            ? "Enter veiled video"
                            : "Enter text room"
                          : "Build your profile"}
                      </span>
                      <span className="btn-arrow"><ArrowIcon /></span>
                    </button>
                    <Link className="btn-ghost" href="/instant">
                      Instant chat (no login)
                    </Link>
                  </>
                ) : null}
                {phase === "waiting" ? (
                  <Link className="btn portal-cta" href="/waiting">
                    <span>Return to queue</span>
                    <span className="btn-arrow"><ArrowIcon /></span>
                  </Link>
                ) : null}
                {phase === "room" ? (
                  <Link className="btn portal-cta" href="/room">
                    <span>Return to room</span>
                    <span className="btn-arrow"><ArrowIcon /></span>
                  </Link>
                ) : null}
                {phase === "reveal" ? (
                  <Link className="btn btn-accent portal-cta" href="/reveal">
                    <span>Make your decision</span>
                    <span className="btn-arrow"><ArrowIcon /></span>
                  </Link>
                ) : null}
                {phase === "matched" ? (
                  <Link className="btn btn-accent portal-cta" href={`/matches/${activePartner.id}`}>
                    <span>Open match chat</span>
                    <span className="btn-arrow"><ArrowIcon /></span>
                  </Link>
                ) : null}
                {phase !== "idle" ? (
                  <button className="btn-ghost" type="button" onClick={resetNight}>
                    Reset tonight
                  </button>
                ) : null}
              </div>
            </div>
          </div>
        </section>
      </div>

      <div className="portal-curtain">
        <div className="portal-curtain-inner">
          <FeatureShowcase />

          {profile ? (
            <div className="profile-preview">
              <ProfileCard profile={profile} />
            </div>
          ) : null}
        </div>
      </div>
    </>
  );
}

function ProfileCard({ profile }: { profile: Profile }) {
  const age = ageFromIso(profile.dateOfBirth);
  return (
    <section className="panel">
      <h2>If you both say yes</h2>
      <p>This card unlocks only after mutual consent. Your name stays private until then.</p>
      <div className="identity">
        <div className="monogram you" aria-hidden="true">
          {initials(profile.name)}
        </div>
        <div>
          <strong>{profile.name}</strong>
          <p className="meta">{age === null ? profile.city : `${age} · ${profile.city}`}</p>
        </div>
      </div>
      <p>{profile.bio}</p>
      <p className="meta">
        {profile.intention} · {profile.gender}
      </p>
      <ul className="chips">
        {profile.interests.map((interest) => (
          <li key={interest} className="chip">
            {interest}
          </li>
        ))}
      </ul>
    </section>
  );
}


