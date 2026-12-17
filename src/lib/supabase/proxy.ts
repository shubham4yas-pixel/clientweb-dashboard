import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import {
  ACTIVE_BUSINESS_COOKIE,
  getClearedActiveBusinessCookieOptions,
} from "@/lib/auth/constants";
import { sanitizeRelativePath } from "@/lib/security/redirect";
import type { Database } from "@/types/database";
import { getSupabaseEnv } from "./env";

const PUBLIC_PREFIXES = [
  "/login",
  "/auth/callback",
  "/auth/error",
  "/contact",
  "/terms",
  "/privacy",
  "/acceptable-use",
  "/cookies",
  "/dpa",
  "/subprocessors",
  "/api/demo-request",
  "/api/health",
  "/opengraph-image",
  "/twitter-image",
];

function isPublicPath(pathname: string): boolean {
  if (pathname === "/") return true;
  return PUBLIC_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

function getSafeNextPath(pathname: string, search: string): string | null {
  if (isPublicPath(pathname)) {
    return null;
  }
  const safe = sanitizeRelativePath(`${pathname}${search}`, "");
  return safe || null;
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

  if (
    pathname === "/" ||
    pathname === "/contact" ||
    pathname.startsWith("/contact/") ||
    pathname === "/terms" ||
    pathname === "/privacy" ||
    pathname === "/acceptable-use" ||
    pathname === "/cookies" ||
    pathname === "/dpa" ||
    pathname === "/subprocessors" ||
    pathname === "/api/demo-request" ||
    pathname === "/api/health"
  ) {
    return NextResponse.next({ request });
  }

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

  if (!user && request.cookies.has(ACTIVE_BUSINESS_COOKIE)) {
    supabaseResponse.cookies.set(
      ACTIVE_BUSINESS_COOKIE,
      "",
      getClearedActiveBusinessCookieOptions(),
    );
  }

  if (!user && !isPublicPath(pathname)) {
    const loginUrl = new URL("/login", request.url);
    const nextPath = getSafeNextPath(pathname, search);
    if (nextPath) {
      loginUrl.searchParams.set("next", nextPath);
    }
    return redirectWithCookies(loginUrl, supabaseResponse);
  }

  const isNavigationRequest =
    request.method === "GET" || request.method === "HEAD";

  if (user && isNavigationRequest && pathname === "/login") {
    return redirectWithCookies(
      new URL("/overview", request.url),
      supabaseResponse,
    );
  }

  return supabaseResponse;
}
