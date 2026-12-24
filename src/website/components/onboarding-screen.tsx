"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { MotionArtCard, SafetyPrismGraphic } from "@/website/components/art-showcase";
import { ProfileForm } from "@/website/components/profile-form";
import { useToast } from "@/website/components/toast";
import { useStore } from "@/lib/store";
import type { Profile, RoomMode } from "@/lib/types";

export function OnboardingScreen() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { toast } = useToast();
  const { state, saveProfile, joinQueue } = useStore();
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const next = searchParams.get("next");
  const modeParam = searchParams.get("mode");
  const mode: RoomMode = modeParam === "video" ? "video" : "text";

  async function onSave(profile: Profile) {
    setSaving(true);
    setError(null);
    const err = await saveProfile(profile);
    if (err) {
      setSaving(false);
      setError(err);
      toast({ title: "Could not save profile", description: err, tone: "error" });
      return;
    }
    if (next === "waiting") {
      const joinErr = await joinQueue(mode);
      setSaving(false);
      if (joinErr) {
        setError(joinErr);
        toast({ title: "Could not enter room queue", description: joinErr, tone: "error" });
        return;
      }
      toast({ title: "Profile saved", description: "Entering the 9:00 PM room…", tone: "spark" });
      router.push("/waiting");
      return;
    }
    setSaving(false);
    toast({ title: "Profile created", description: "You are ready for tonight's rooms.", tone: "success" });
    router.push("/you");
  }

  return (
    <section className="onboarding-shell">
      <div className="onboarding-hero-head">
        <div>
          <span className="meta">4-STEP SETUP · TAKES UNDER 90 SECONDS</span>
          <h1>Create your profile</h1>
          <p className="lede">
            Set up your 9:00 PM room and veiled Discover card. Your name and photos stay hidden behind the veil until both people say yes.
          </p>
          {error ? <p className="field-error" role="alert">{error}</p> : null}
        </div>
        {state.profile ? (
          <Link href="/you" className="btn-ghost">
            View Bento Studio &rarr;
          </Link>
        ) : null}
      </div>

      <div className="onboarding-studio-grid">
        <div className="onboarding-wizard-col">
          <ProfileForm
            initial={state.profile}
            submitLabel={saving ? "Saving..." : (next === "waiting" ? "Save & enter tonight's room" : "Save & open profile")}
            onSave={onSave}
          />
        </div>

        <aside className="onboarding-trust-col" aria-label="Privacy and setup guide">
          <div className="onboarding-art-card">
            <MotionArtCard
              src="/art/human-room-duo.jpg"
              alt="Two 3D stylized strangers separated by a frosted glass veil"
              badge="VEIL BY DEFAULT"
              caption="Words first. Photos unlock only on mutual yes."
              aspect="square"
              floatMode="breathe"
            />
          </div>

          <div className="panel onboarding-trust-card">
            <div className="onboarding-trust-head">
              <SafetyPrismGraphic size={38} />
              <div>
                <span className="meta">BUILT FOR TRUST</span>
                <h2>What stays private</h2>
              </div>
            </div>
            <ul className="onboarding-trust-list">
              <li>
                <strong>Name &amp; photos stay veiled</strong>
                <span className="quiet">Locked during every 7-minute room and veiled on Discover until mutual match.</span>
              </li>
              <li>
                <strong>City-level matching only</strong>
                <span className="quiet">We never ask for or store GPS coordinates.</span>
              </li>
              <li>
                <strong>Delete anytime</strong>
                <span className="quiet">Hold-to-clear removes your profile and history on the spot.</span>
              </li>
            </ul>
          </div>
        </aside>
      </div>
    </section>
  );
}

