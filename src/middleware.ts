import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const PROTECTED = ["/waiting", "/room", "/reveal", "/matches", "/discover", "/wavelength", "/onboarding", "/you", "/groups", "/admin"];

export async function middleware(request: NextRequest) {
  let response = NextResponse.next({ request });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  // Without auth config there is no way to verify an admin; refuse rather than expose the panel.
  if (!url || !key) {
    if (request.nextUrl.pathname.startsWith("/admin")) {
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
  const path = request.nextUrl.pathname;
  const needsAuth = PROTECTED.some((p) => path === p || path.startsWith(p + "/"));

  if (path === "/admin/login") {
    if (data.user) {
      const { data: profile } = await supabase.from("profiles").select("is_admin").eq("id", data.user.id).maybeSingle();
      if (profile?.is_admin) return NextResponse.redirect(new URL("/admin", request.url));
    }
    return response;
  }

  if (needsAuth && !data.user) {
    const signIn = new URL(path.startsWith("/admin") ? "/admin/login" : "/auth", request.url);
    signIn.searchParams.set("next", path + request.nextUrl.search);
    return NextResponse.redirect(signIn);
  }

  if (path.startsWith("/admin") && data.user) {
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
