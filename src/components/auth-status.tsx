"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useStore } from "@/lib/store";

const DIRECT_AUTH_KEY = "same_page_direct_user";

export function AuthStatus() {
  const pathname = usePathname();
  const { state } = useStore();
  const [directEmail, setDirectEmail] = useState<string | null>(null);

  useEffect(() => {
    const sync = () => {
      try {
        setDirectEmail(localStorage.getItem(DIRECT_AUTH_KEY) || state.profile?.email || null);
      } catch {
        setDirectEmail(state.profile?.email || null);
      }
    };
    sync();
    window.addEventListener("same-page-auth-change", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("same-page-auth-change", sync);
      window.removeEventListener("storage", sync);
    };
  }, [state.profile?.email]);

  if (!directEmail) {
    const href = pathname && pathname !== "/auth" ? `/auth?next=${encodeURIComponent(pathname)}` : "/auth";
    return (
      <Link className="auth-link" href={href}>
        Sign in
      </Link>
    );
  }

  return (
    <Link className="auth-link auth-signed-pill" href="/auth" title={`Signed in as ${directEmail}`}>
      <span className="auth-dot" aria-hidden="true" />
      <span>{directEmail.split("@")[0].slice(0, 12)}</span>
    </Link>
  );
}
