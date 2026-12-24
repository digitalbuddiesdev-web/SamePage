"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { ProfileForm } from "@/website/components/profile-form";
import { AnimatedSwitch } from "@/website/components/ui/animated-switch";
import { HoldToConfirmButton } from "@/website/components/ui/hold-to-confirm";
import { VoiceIntroWidget } from "@/website/components/voice-intro";
import { useToast } from "@/website/components/toast";
import { getTrustScore } from "@/lib/trust";
import { useStore } from "@/lib/store";
import { ageFromIso } from "@/lib/time";
import type { Profile } from "@/lib/types";

export function YouScreen() {
  const router = useRouter();
  const { toast } = useToast();
  const { state, saveProfile, deleteMyAccount } = useStore();
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [editing, setEditing] = useState(!state.profile);
  const [veilPreview, setVeilPreview] = useState(false);
  const [photoIdx, setPhotoIdx] = useState(0);
  const [vibeNight, setVibeNight] = useState(72);
  const [vibeSpontaneous, setVibeSpontaneous] = useState(58);
  const [trustScore] = useState(() => getTrustScore());

  const profile = state.profile;
  const photos =
    profile?.photos && profile.photos.length > 0
      ? profile.photos
      : ["/art/character-male.jpg", "/art/human-wavelength.jpg", "/art/human-room-duo.jpg", "/images/night-ritual.webp"];

  const deckCount = Object.keys(state.wavelength.deck).length;
  const scenarioCount = Object.keys(state.wavelength.scenarios).length;
  const dailyDone = Boolean(state.wavelength.dailyQuestion.trim());
  const wavelengthDone = deckCount + scenarioCount + (dailyDone ? 1 : 0);
  const age = profile?.dateOfBirth ? ageFromIso(profile.dateOfBirth) : null;

  async function onSave(nextProfile: Profile) {
    setSaveError(null);
    const err = await saveProfile(nextProfile);
    if (err) {
      setSaveError(err);
      toast({ title: "Could not save profile", description: err, tone: "error" });
      return;
    }
    setSaved(true);
    setEditing(false);
    toast({ title: "Profile updated", tone: "success" });
  }

  function remove() {
    void deleteMyAccount().then(() => {
      setEditing(true);
      router.replace("/you");
    });
  }

  return (
    <div className="bento-profile-page">
      {/* Top Studio Header */}
      <div className="bento-profile-header">
        <div>
          <span className="meta">YOUR PROFILE STUDIO</span>
          <h1>{profile ? profile.name : "Build your Same Page profile"}</h1>
          <p className="lede">
            {profile
              ? "Preview your dark-glass Bento card as a mutual match sees it—or switch to edit your 4+ photos, bio, and preferences."
              : "Complete the 4-step wizard below. Your name and photos stay behind the veil until a mutual Yes."}
          </p>
        </div>

        {profile ? (
          <div className="bento-header-controls">
            <span className="status-pill">
              <span className="status-pill-dot" aria-hidden="true" />
              Trust {trustScore}✦
            </span>
            <label className="switch-row-label" htmlFor="bento-veil-switch">
              <span>{veilPreview ? "Veiled view" : "Mutual reveal view"}</span>
              <AnimatedSwitch
                id="bento-veil-switch"
                size="sm"
                checked={veilPreview}
                onCheckedChange={setVeilPreview}
                ariaLabel="Toggle veiled vs revealed profile preview"
                onIcon="◌"
                offIcon="✦"
              />
            </label>
            <button
              type="button"
              className="btn-ghost"
              onClick={() => setEditing((v) => !v)}
            >
              {editing ? "Preview Bento card" : "Edit profile & photos"}
            </button>
          </div>
        ) : null}
      </div>

      {saveError ? <p className="field-error" role="alert">{saveError}</p> : null}

      <AnimatePresence mode="wait" initial={false}>
        {editing || !profile ? (
          <motion.div
            key="edit-mode"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.24 }}
            className="bento-edit-wrap"
          >
            <ProfileForm
              initial={profile}
              submitLabel={profile ? "Save changes" : "Create profile"}
              onSave={onSave}
              notice={saved ? "Profile saved." : null}
            />
          </motion.div>
        ) : (
          <motion.div
            key="bento-mode"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -14 }}
            transition={{ duration: 0.26 }}
            className="bento-grid"
          >
            {/* Cell 1: Hero Photo Stack (2x2) */}
            <article className="bento-cell bento-hero-photo panel">
              <div className="swipe-photo-bars" aria-hidden="true">
                {photos.map((_, idx) => (
                  <span key={idx} className={idx === photoIdx % photos.length ? "is-active" : ""} />
                ))}
              </div>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={photos[photoIdx % photos.length]}
                alt={`${profile.name} photo ${(photoIdx % photos.length) + 1}`}
                className="bento-photo-img"
                style={{
                  filter: veilPreview
                    ? "blur(16px) brightness(0.76) saturate(1.1)"
                    : "blur(0px) saturate(1.04)",
                }}
              />
              <div className="bento-photo-scrim" aria-hidden="true" />
              <button
                type="button"
                className="swipe-tap-zone is-prev"
                aria-label="Previous photo"
                onClick={() => setPhotoIdx((i) => (i - 1 + photos.length) % photos.length)}
              />
              <button
                type="button"
                className="swipe-tap-zone is-next"
                aria-label="Next photo"
                onClick={() => setPhotoIdx((i) => (i + 1) % photos.length)}
              />
              <div className="bento-photo-overlay">
                <div>
                  <span className="status-pill" data-tone="rose">
                    <span className="status-pill-dot" aria-hidden="true" />
                    {veilPreview ? "Behind 9 PM veil" : "Mutual match view"}
                  </span>
                  <h2>
                    {profile.name}
                    {age ? `, ${age}` : ""}
                  </h2>
                  <p className="meta">
                    {profile.city} · {profile.intention}
                  </p>
                </div>
                <span className="meta">
                  {(photoIdx % photos.length) + 1}/{photos.length} photos
                </span>
              </div>
            </article>

            {/* Cell 2: Bio & Nightly Identity + Interactive Vibe Check Sliders */}
            <article className="bento-cell bento-bio-cell panel">
              <span className="meta">ABOUT ME</span>
              <p className="bento-bio-text">{profile.bio}</p>
              <div className="vibe-sliders-box" aria-label="Interactive vibe check sliders">
                <label className="vibe-slider-row">
                  <div className="vibe-slider-labels">
                    <span>Early Walk</span>
                    <strong>Night Owl · {vibeNight}%</strong>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={vibeNight}
                    onChange={(e) => setVibeNight(Number(e.target.value))}
                  />
                </label>
                <label className="vibe-slider-row">
                  <div className="vibe-slider-labels">
                    <span>Planner</span>
                    <strong>Spontaneous · {vibeSpontaneous}%</strong>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={vibeSpontaneous}
                    onChange={(e) => setVibeSpontaneous(Number(e.target.value))}
                  />
                </label>
              </div>
              <VoiceIntroWidget />
              <div className="bento-stat-row">
                <div className="bento-mini-stat">
                  <strong>{profile.photos?.length ?? 0}/6</strong>
                  <small>Photos uploaded</small>
                </div>
                <div className="bento-mini-stat">
                  <strong>{wavelengthDone}/8</strong>
                  <small>Wavelength game</small>
                </div>
                <div className="bento-mini-stat">
                  <strong>{profile.ageMin}–{profile.ageMax}</strong>
                  <small>Age preference</small>
                </div>
              </div>
            </article>

            {/* Cell 3: Wavelength Signal Card */}
            <article className="bento-cell bento-wave-cell panel">
              <div className="bento-cell-head">
                <span className="meta">WAVELENGTH AURA</span>
                <Link href="/wavelength" className="feature-link">
                  Play deck &rarr;
                </Link>
              </div>
              {state.wavelength.dailyQuestion ? (
                <blockquote className="bento-daily-quote">
                  &ldquo;{state.wavelength.dailyQuestion}&rdquo;
                </blockquote>
              ) : (
                <p className="quiet">
                  Complete your Daily Question on Wavelength to generate your 9:00 PM opener spark.
                </p>
              )}
              <div className="bento-signal-chips">
                {Object.entries(state.wavelength.deck)
                  .slice(0, 2)
                  .map(([k, v]) => (
                    <span key={k} className="chip" data-shared="true">
                      ✦ {v}
                    </span>
                  ))}
              </div>
            </article>

            {/* Cell 4: Interests & Sparks */}
            <article className="bento-cell bento-interests-cell panel">
              <span className="meta">CONVERSATION SPARKS</span>
              <div className="chips">
                {profile.interests.map((interest) => (
                  <span key={interest} className="chip">
                    {interest}
                  </span>
                ))}
              </div>
              <div className="bento-quick-links">
                <Link href="/discover" className="btn">
                  Open Swipe Deck &rarr;
                </Link>
                <Link href="/waiting" className="btn-ghost">
                  Enter 9 PM Room
                </Link>
              </div>
            </article>

            {/* Cell 5: Privacy & Data Control (Full-width bottom bento bar) */}
            <article className="bento-cell bento-danger-cell panel">
              <div>
                <span className="meta">ACCOUNT &amp; PRIVACY</span>
                <h2>Control your data</h2>
                <p className="quiet">
                  Press and hold to delete your profile, room history, and matches—release early to cancel.
                </p>
              </div>
              <div className="actions">
                <Link className="btn-ghost" href="/safety">
                  Safety &amp; Trust
                </Link>
                <HoldToConfirmButton
                  size="md"
                  variant="danger"
                  label="Hold to clear account"
                  holdingLabel="Keep holding…"
                  confirmedLabel="Cleared"
                  onConfirm={() => window.setTimeout(remove, 550)}
                />
              </div>
            </article>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
