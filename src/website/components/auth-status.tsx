"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { createClient as createSupabaseClient } from "@/lib/supabase/client";

export function AuthStatus() {
  const pathname = usePathname();
  const [email, setEmail] = useState<string | null>(null);

  useEffect(() => {
    const supabase = createSupabaseClient();
    if (!supabase) return;
    void supabase.auth.getSession().then(({ data }) => setEmail(data.session?.user.email ?? null));
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => setEmail(session?.user.email ?? null));
    return () => sub.subscription.unsubscribe();
  }, []);

  if (!email) {
    const href = pathname && pathname !== "/auth" ? `/auth?next=${encodeURIComponent(pathname)}` : "/auth";
    return <Link className="auth-link" href={href}>Sign in</Link>;
  }

  return (
    <Link className="auth-link auth-signed-pill" href="/auth" title={`Signed in as ${email}`}>
      <span className="auth-dot" aria-hidden="true" />
      <span>{email.split("@")[0].slice(0, 12)}</span>
    </Link>
  );
}
