import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { Database } from "@/types/database";
import { getSupabaseEnv } from "./env";

const PUBLIC_PATHS = ["/login", "/auth/callback", "/auth/error"];

function isPublicPath(pathname: string): boolean {
  return PUBLIC_PATHS.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

function getSafeNextPath(pathname: string, search: string): string | null {
  if (pathname === "/" || isPublicPath(pathname)) {
    return null;
  }
  const candidate = `${pathname}${search}`;
  if (!candidate.startsWith("/") || candidate.startsWith("//")) {
    return null;
  }
  return candidate;
}

function redirectWithCookies(
  target: URL,
  sourceResponse: NextResponse,
): NextResponse {
  const redirectResponse = NextResponse.redirect(target);
  sourceResponse.cookies.getAll().forEach((cookie) => {
    redirectResponse.cookies.set(cookie);
  });
  return redirectResponse;
}

/**
 * Refreshes the Supabase Auth session cookie and enforces authentication
 * across all ClientWeb dashboard routes.
 */
export async function updateSessionAndProtectRoutes(request: NextRequest) {
  const { url, anonKey, isConfigured } = getSupabaseEnv();
  const { pathname, search } = request.nextUrl;

  if (!isConfigured) {
    if (!isPublicPath(pathname)) {
      return NextResponse.redirect(new URL("/login", request.url));
    }
    return NextResponse.next({ request });
  }

  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient<Database>(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value);
        });
        supabaseResponse = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => {
          supabaseResponse.cookies.set(name, value, options);
        });
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user && !isPublicPath(pathname)) {
    const loginUrl = new URL("/login", request.url);
    const nextPath = getSafeNextPath(pathname, search);
    if (nextPath) {
      loginUrl.searchParams.set("next", nextPath);
    }
    return redirectWithCookies(loginUrl, supabaseResponse);
  }

  if (user && (pathname === "/login" || pathname === "/")) {
    return redirectWithCookies(
      new URL("/overview", request.url),
      supabaseResponse,
    );
  }

  return supabaseResponse;
}
