"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ProfileForm } from "@/components/profile-form";
import { HoldToConfirmButton } from "@/components/ui/hold-to-confirm";
import { useStore } from "@/lib/store";
import type { Profile } from "@/lib/types";

export function YouScreen() {
  const router = useRouter();
  const { state, saveProfile, deleteMyAccount } = useStore();
  const [saved, setSaved] = useState(false);
  const hasProfile = state.profile !== null;

  useEffect(() => {
    if (!hasProfile) router.replace("/onboarding");
  }, [hasProfile, router]);

  function onSave(profile: Profile) {
    saveProfile(profile);
    setSaved(true);
  }

  function remove() {
    void deleteMyAccount().then(() => {
      router.replace("/onboarding");
    });
  }

  if (!state.profile) return null;

  return (
    <>
      <h1>You</h1>
      <p className="lede">What the other person sees if you both say yes. The room never shows your name before that.</p>
      <ProfileForm
        initial={state.profile}
        submitLabel="Save profile"
        onSave={onSave}
        notice={saved ? "Saved." : null}
      />
      <section className="panel follow">
        <h2>Wavelength &amp; Safety</h2>
        <p>
          Refine your Personality Deck, Scenario Room answers, and Daily Question-or review how room privacy and reporting work.
        </p>
        <div className="actions">
          <Link className="btn-ghost" href="/wavelength">Open Wavelength</Link>
          <Link className="btn-ghost" href="/safety">Safety &amp; Trust</Link>
        </div>
      </section>
      <section className="panel follow">
        <h2>Your data</h2>
        <p>Your profile, room history, and matches stay private to your account and this device. Press and hold to clear—release early to cancel.</p>
        <div className="actions">
          <HoldToConfirmButton
            size="md"
            variant="danger"
            label="Hold to delete account & data"
            holdingLabel="Keep holding to clear…"
            confirmedLabel="Cleared"
            onConfirm={() => window.setTimeout(remove, 550)}
          />
        </div>
      </section>
    </>
  );
}

