/**
 * Server-only platform administrator allowlist verification.
 * Reads `PLATFORM_LEAD_ADMIN_USER_IDS` strictly on the server and fails closed
 * whenever the allowlist is missing, empty, or malformed.
 *
 * Workspace membership roles (`owner`, `admin`, `staff`) are NEVER sufficient
 * to access platform-wide demo leads.
 */

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export interface PlatformAdminAllowlistResult {
  configured: boolean;
  allowedIds: ReadonlySet<string>;
}

/**
 * Strictly parses a comma-separated list of Supabase Auth user UUIDs.
 * Fails closed (`configured: false`, empty set) if missing, empty, or if any
 * non-empty token fails UUID validation.
 */
export function parsePlatformLeadAdminIds(
  rawValue: string | undefined = process.env.PLATFORM_LEAD_ADMIN_USER_IDS,
): PlatformAdminAllowlistResult {
  if (typeof window !== "undefined") {
    throw new Error("platform-admin helpers must only execute on the server.");
  }

  if (typeof rawValue !== "string") {
    return { configured: false, allowedIds: new Set() };
  }

  const trimmed = rawValue.trim();
  if (!trimmed) {
    return { configured: false, allowedIds: new Set() };
  }

  const tokens = trimmed.split(",").map((part) => part.trim());
  if (tokens.some((token) => token.length === 0 || !UUID_REGEX.test(token))) {
    return { configured: false, allowedIds: new Set() };
  }

  return {
    configured: true,
    allowedIds: new Set(tokens.map((token) => token.toLowerCase())),
  };
}

/**
 * Returns true ONLY if `userId` is a valid UUID present in the configured,
 * valid `PLATFORM_LEAD_ADMIN_USER_IDS` allowlist. Fails closed otherwise.
 */
export function isAuthorizedPlatformLeadAdmin(
  userId: string | null | undefined,
  rawAllowlist?: string | undefined,
): boolean {
  if (typeof window !== "undefined") {
    throw new Error("isAuthorizedPlatformLeadAdmin must only execute on the server.");
  }

  if (typeof userId !== "string") {
    return false;
  }

  const normalizedUserId = userId.trim().toLowerCase();
  if (!UUID_REGEX.test(normalizedUserId)) {
    return false;
  }

  const allowlist = parsePlatformLeadAdminIds(rawAllowlist);
  if (!allowlist.configured) {
    return false;
  }

  return allowlist.allowedIds.has(normalizedUserId);
}
