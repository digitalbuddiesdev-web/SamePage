import { Suspense } from "react";
import { AuthScreen } from "@/components/auth-screen";

export default function AuthPage() {
  return (
    <Suspense fallback={<div className="skeleton" aria-label="Loading sign in" />}>
      <AuthScreen />
    </Suspense>
  );
}
