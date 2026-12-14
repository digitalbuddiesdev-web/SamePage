import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const PROTECTED = ["/waiting", "/room", "/reveal", "/matches", "/discover", "/wavelength", "/onboarding", "/you", "/groups", "/admin"];

export async function middleware(request: NextRequest) {
  const host = (request.headers.get("host") || "").toLowerCase();
  const appMode = process.env.APP_MODE; // "admin" | "web" | undefined
  const isAdminHost = appMode === "admin" || host.startsWith("admin.");
  const isWebOnly = appMode === "web" && !host.startsWith("admin.");
  const rawPath = request.nextUrl.pathname;

  // On the public-only deployment, hide /admin routes completely.
  if (isWebOnly && (rawPath === "/admin" || rawPath.startsWith("/admin/"))) {
    return new NextResponse("Not Found", { status: 404 });
  }

  // On the dedicated admin deployment/subdomain, map "/" -> "/admin".
  if (isAdminHost && rawPath === "/") {
    return NextResponse.redirect(new URL("/admin", request.url));
  }

  let response = NextResponse.next({ request });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  // Without auth config there is no way to verify an admin; refuse rather than expose the panel.
  if (!url || !key) {
    if (isAdminHost || rawPath.startsWith("/admin")) {
      return new NextResponse("Admin is not configured.", { status: 503 });
    }
    return response;
  }

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });
  const { data } = await supabase.auth.getUser();
  const path = rawPath;
  const needsAuth = isAdminHost
    ? path.startsWith("/admin") && path !== "/admin/login"
    : PROTECTED.some((p) => path === p || path.startsWith(p + "/"));

  if (path === "/admin/login") {
    if (data.user) {
      const { data: profile } = await supabase.from("profiles").select("is_admin").eq("id", data.user.id).maybeSingle();
      if (profile?.is_admin) return NextResponse.redirect(new URL("/admin", request.url));
    }
    return response;
  }

  // Keep the dedicated admin deployment focused strictly on admin + auth/assets.
  if (
    isAdminHost &&
    !path.startsWith("/admin") &&
    !path.startsWith("/api/") &&
    !path.startsWith("/auth/") &&
    !path.startsWith("/_next/") &&
    !path.startsWith("/brand/") &&
    path !== "/favicon.ico"
  ) {
    return NextResponse.redirect(new URL("/admin", request.url));
  }

  if (needsAuth && !data.user) {
    const signIn = new URL(isAdminHost || path.startsWith("/admin") ? "/admin/login" : "/auth", request.url);
    signIn.searchParams.set("next", path + request.nextUrl.search);
    return NextResponse.redirect(signIn);
  }

  if ((isAdminHost || path.startsWith("/admin")) && path !== "/admin/login" && data.user) {
    const { data: profile } = await supabase.from("profiles").select("is_admin").eq("id", data.user.id).maybeSingle();
    if (!profile?.is_admin) {
      const signIn = new URL("/admin/login", request.url);
      signIn.searchParams.set("error", "not_admin");
      return NextResponse.redirect(signIn);
    }
  }

  return response;
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"] };
