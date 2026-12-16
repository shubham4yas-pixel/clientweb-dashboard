export const ACTIVE_BUSINESS_COOKIE = "clientweb_active_business";

/**
 * Cookie attributes used when clearing `clientweb_active_business` across
 * server actions, route handlers, and Next.js proxy responses.
 */
export function getClearedActiveBusinessCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  };
}
