/**
 * Formatting helpers for timestamps, WhatsApp numbers, roles, and text snippets.
 */

export type NormalizedMessageRole = "user" | "assistant" | "system";

export function normalizeMessageRole(
  role: string | null | undefined,
): NormalizedMessageRole {
  const value = (role ?? "").trim().toLowerCase();
  if (
    value === "user" ||
    value === "customer" ||
    value === "inbound" ||
    value === "human"
  ) {
    return "user";
  }
  if (
    value === "assistant" ||
    value === "ai" ||
    value === "bot" ||
    value === "model" ||
    value === "outbound"
  ) {
    return "assistant";
  }
  return "system";
}

export function formatWhatsAppNumber(waId: string): string {
  const trimmed = waId.trim();
  if (!trimmed) return "Unknown";

  const digits = trimmed.replace(/\D/g, "");
  if (/^\+?\d{7,15}$/.test(trimmed) && digits.length >= 10) {
    // Group common E.164 country codes (e.g., +91 98765 43210 or +1 555 123 4567) for readability.
    if (digits.length === 11 && digits.startsWith("1")) {
      return `+1 ${digits.slice(1, 4)} ${digits.slice(4, 7)} ${digits.slice(7)}`;
    }
    if (digits.length === 12) {
      return `+${digits.slice(0, 2)} ${digits.slice(2, 7)} ${digits.slice(7)}`;
    }
    return `+${digits}`;
  }

  if (trimmed.startsWith("+")) return trimmed;
  if (/^\d{7,15}$/.test(trimmed)) {
    return `+${trimmed}`;
  }
  return trimmed;
}

/**
 * Resolves a human-friendly display name from Supabase Auth `user_metadata`
 * with a clean fallback derived from the email address (never hardcoded).
 */
export function resolveUserDisplayName(
  userMetadata: Record<string, unknown> | null | undefined,
  email: string | null | undefined,
): string {
  const readString = (key: string): string => {
    const val = userMetadata?.[key];
    return typeof val === "string" ? val.trim() : "";
  };

  const fullName =
    readString("full_name") ||
    readString("name") ||
    readString("display_name");
  if (fullName) {
    return fullName;
  }

  const combinedParts = [readString("first_name"), readString("last_name")]
    .filter(Boolean)
    .join(" ");
  if (combinedParts) {
    return combinedParts;
  }

  const preferred = readString("preferred_username") || readString("user_name");
  if (preferred) {
    return preferred;
  }

  const localPart = (email ?? "").split("@")[0]?.trim() ?? "";
  if (localPart) {
    const words = localPart
      .replace(/[._-]+/g, " ")
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1));
    if (words.length > 0) {
      return words.join(" ");
    }
  }

  return "Account User";
}

export function formatRoleLabel(role: string | null | undefined): string {
  const trimmed = (role ?? "").trim();
  if (!trimmed) return "Member";
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1).toLowerCase();
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export function formatDateOnly(iso: string | null | undefined): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

export function formatMessageTime(iso: string | null | undefined): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

export function formatDayKey(iso: string | null | undefined): string {
  if (!iso) return "unknown";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "unknown";
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function formatDayLabel(iso: string | null | undefined): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const now = new Date();
  const todayKey = formatDayKey(now.toISOString());
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const yesterdayKey = formatDayKey(yesterday.toISOString());
  const key = formatDayKey(iso);

  if (key === todayKey) return "Today";
  if (key === yesterdayKey) return "Yesterday";

  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: date.getFullYear() !== now.getFullYear() ? "numeric" : undefined,
  }).format(date);
}

export function formatRelativeTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";

  const diffSeconds = Math.round((date.getTime() - Date.now()) / 1000);
  const absSeconds = Math.abs(diffSeconds);
  const rtf = new Intl.RelativeTimeFormat("en", { numeric: "auto" });

  if (absSeconds < 60) return "Just now";
  if (absSeconds < 3600) {
    return rtf.format(Math.round(diffSeconds / 60), "minute");
  }
  if (absSeconds < 86400) {
    return rtf.format(Math.round(diffSeconds / 3600), "hour");
  }
  if (absSeconds < 604800) {
    return rtf.format(Math.round(diffSeconds / 86400), "day");
  }
  return formatDateOnly(iso);
}

export function getInitials(nameOrPhone: string): string {
  const cleaned = nameOrPhone.trim();
  if (!cleaned) return "WA";
  if (/^[+\d\s()-]+$/.test(cleaned)) {
    const digits = cleaned.replace(/\D/g, "");
    return digits.slice(-2) || "WA";
  }
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return `${parts[0][0] ?? ""}${parts[1][0] ?? ""}`.toUpperCase();
}

export function maskUserId(userId: string | null | undefined): string {
  const trimmed = (userId ?? "").trim();
  if (!trimmed) return "Unknown user";
  if (trimmed.length <= 10) {
    return `${trimmed.slice(0, 2)}••••${trimmed.slice(-2)}`;
  }
  return `${trimmed.slice(0, 6)}••••${trimmed.slice(-4)}`;
}
