"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { ProfileForm } from "@/components/profile-form";
import { useStore } from "@/lib/store";
import type { Profile, RoomMode } from "@/lib/types";

export function OnboardingScreen() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { state, saveProfile, joinQueue } = useStore();

  const next = searchParams.get("next");
  const modeParam = searchParams.get("mode");
  const mode: RoomMode = modeParam === "video" ? "video" : "text";

  function onSave(profile: Profile) {
    saveProfile(profile);
    if (next === "waiting") {
      joinQueue(mode);
      router.push("/waiting");
      return;
    }
    router.push("/");
  }

  return (
    <section className="onboarding-shell">
      <h1>Create your profile</h1>
      <p className="lede">
        Four quick steps set up your 9:00 PM room. Your name and details stay behind the veil until a mutual yes.
      </p>
      <ProfileForm
        initial={state.profile}
        submitLabel={next === "waiting" ? "Save & enter tonight's room" : "Save and continue"}
        onSave={onSave}
      />
    </section>
  );
}
