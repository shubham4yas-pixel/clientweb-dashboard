import type { CustomerMemoryRecord, JsonValue } from "@/types/database";

export interface ParsedCustomerMemory {
  customerName: string | null;
  preferences: string[];
  summary: string | null;
  rawMemoryText: string | null;
  metadataEntries: Array<{ key: string; value: string }>;
  updatedAt: string | null;
}

const NAME_KEYS = [
  "name",
  "customer_name",
  "full_name",
  "profile_name",
  "display_name",
  "first_name",
];

const PREFERENCE_KEYS = [
  "preferences",
  "saved_preferences",
  "interests",
  "tags",
  "topics",
  "language",
  "preferred_language",
  "preferred_time",
  "preferred_channel",
  "tone",
  "notes",
];

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }
  return value as Record<string, unknown>;
}

function tryParseJsonString(value: unknown): unknown {
  if (typeof value !== "string") return value;
  const trimmed = value.trim();
  if (
    (trimmed.startsWith("{") && trimmed.endsWith("}")) ||
    (trimmed.startsWith("[") && trimmed.endsWith("]"))
  ) {
    try {
      return JSON.parse(trimmed);
    } catch {
      return value;
    }
  }
  return value;
}

function stringifyPrimitive(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : null;
  }
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  return null;
}

function extractNameFromRecord(record: Record<string, unknown> | null): string | null {
  if (!record) return null;
  for (const key of NAME_KEYS) {
    const candidate = stringifyPrimitive(record[key]);
    if (candidate) return candidate;
  }
  const profile = asRecord(record.profile) ?? asRecord(record.customer);
  if (profile) {
    for (const key of NAME_KEYS) {
      const candidate = stringifyPrimitive(profile[key]);
      if (candidate) return candidate;
    }
  }
  return null;
}

function extractNameFromText(text: string): string | null {
  const match = text.match(/(?:^|\n)\s*(?:customer\s*)?name\s*:\s*([^\n,;]+)/i);
  if (match && match[1]) {
    const candidate = match[1].trim();
    if (candidate.length > 0 && candidate.length <= 80) {
      return candidate;
    }
  }
  return null;
}

function collectPreferencesFromValue(
  value: unknown,
  prefix?: string,
): string[] {
  if (value === null || value === undefined) return [];

  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) return [];
    return prefix ? [`${prefix}: ${trimmed}`] : [trimmed];
  }

  if (typeof value === "number" || typeof value === "boolean") {
    return prefix ? [`${prefix}: ${String(value)}`] : [String(value)];
  }

  if (Array.isArray(value)) {
    const items: string[] = [];
    for (const entry of value) {
      const primitive = stringifyPrimitive(entry);
      if (primitive) {
        items.push(primitive);
      } else {
        const nested = asRecord(entry);
        if (nested) {
          Object.entries(nested).forEach(([k, v]) => {
            const p = stringifyPrimitive(v);
            if (p) items.push(`${k}: ${p}`);
          });
        }
      }
    }
    return items;
  }

  const record = asRecord(value);
  if (record) {
    const items: string[] = [];
    Object.entries(record).forEach(([k, v]) => {
      const p = stringifyPrimitive(v);
      if (p) {
        items.push(`${k.replaceAll("_", " ")}: ${p}`);
      } else if (Array.isArray(v)) {
        v.forEach((nested) => {
          const np = stringifyPrimitive(nested);
          if (np) items.push(`${k.replaceAll("_", " ")}: ${np}`);
        });
      }
    });
    return items;
  }

  return [];
}

function extractPreferences(
  memoryObj: Record<string, unknown> | null,
  metadataObj: Record<string, unknown> | null,
): string[] {
  const collected = new Set<string>();

  const scan = (source: Record<string, unknown> | null) => {
    if (!source) return;
    for (const key of PREFERENCE_KEYS) {
      if (!(key in source)) continue;
      const val = source[key];
      const usePrefix =
        key !== "preferences" &&
        key !== "saved_preferences" &&
        key !== "interests" &&
        key !== "tags" &&
        key !== "topics" &&
        key !== "notes"
          ? key.replaceAll("_", " ")
          : undefined;
      collectPreferencesFromValue(val, usePrefix).forEach((item) => {
        if (item.length > 0 && item.length <= 160) {
          collected.add(item);
        }
      });
    }
  };

  scan(metadataObj);
  scan(memoryObj);

  return Array.from(collected);
}

function formatJsonSummary(value: JsonValue | unknown): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : null;
  }
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}

/**
 * Normalizes `customer_memory` rows regardless of whether `memory` is stored
 * as plain text, JSON string, or JSONB alongside `metadata`.
 */
export function parseCustomerMemory(
  record: CustomerMemoryRecord | null | undefined,
): ParsedCustomerMemory {
  if (!record) {
    return {
      customerName: null,
      preferences: [],
      summary: null,
      rawMemoryText: null,
      metadataEntries: [],
      updatedAt: null,
    };
  }

  const parsedMemory = tryParseJsonString(record.memory);
  const memoryObj = asRecord(parsedMemory);
  const metadataObj = asRecord(record.metadata);

  let customerName =
    extractNameFromRecord(metadataObj) ?? extractNameFromRecord(memoryObj);

  if (!customerName && typeof parsedMemory === "string") {
    customerName = extractNameFromText(parsedMemory);
  }

  const preferences = extractPreferences(memoryObj, metadataObj);

  const summaryCandidate =
    (memoryObj && stringifyPrimitive(memoryObj.summary)) ??
    (metadataObj && stringifyPrimitive(metadataObj.summary)) ??
    (typeof parsedMemory === "string" ? parsedMemory.trim() : null);

  const metadataEntries: Array<{ key: string; value: string }> = [];
  if (metadataObj) {
    Object.entries(metadataObj).forEach(([key, value]) => {
      const primitive = stringifyPrimitive(value);
      if (primitive) {
        metadataEntries.push({ key, value: primitive });
      } else if (value !== null && value !== undefined) {
        metadataEntries.push({ key, value: JSON.stringify(value) });
      }
    });
  }

  return {
    customerName,
    preferences,
    summary: summaryCandidate && summaryCandidate.length > 0 ? summaryCandidate : null,
    rawMemoryText: formatJsonSummary(record.memory),
    metadataEntries,
    updatedAt: record.updated_at ?? record.created_at ?? null,
  };
}
