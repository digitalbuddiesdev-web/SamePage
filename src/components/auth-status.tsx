"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

export function AuthStatus() {
  const [email, setEmail] = useState<string | null>(null);
  const [enabled, setEnabled] = useState(true);
  useEffect(() => {
    const supabase = createClient();
    if (!supabase) { setEnabled(false); return; }
    void supabase.auth.getUser().then(({ data }) => setEmail(data.user?.email ?? null));
    const { data } = supabase.auth.onAuthStateChange((_event, session) => setEmail(session?.user?.email ?? null));
    return () => data.subscription.unsubscribe();
  }, []);
  if (!enabled) return null;
  if (!email) return <Link className="auth-link" href="/auth">Sign in</Link>;
  return <button className="auth-link auth-button" type="button" onClick={() => void createClient()?.auth.signOut()}>Sign out</button>;
}
