import { Suspense } from "react";
import { OnboardingScreen } from "@/website/components/onboarding-screen";

export default function Page() {
  return (
    <Suspense fallback={<div className="skeleton" aria-label="Loading profile setup" />}>
      <OnboardingScreen />
    </Suspense>
  );
}
