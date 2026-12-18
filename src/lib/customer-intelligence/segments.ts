import type {
  CustomerSegmentSummary,
  CustomerSegmentTag,
  UnifiedCustomerProfile,
} from "./types";

interface SegmentDefinition {
  slug: string;
  name: string;
  description: string;
  source: "system_derived" | "rule_based";
  matches: (profile: UnifiedCustomerProfile) => boolean;
}

const SEGMENT_DEFINITIONS: readonly SegmentDefinition[] = [
  {
    slug: "active_7d",
    name: "Active (Last 7 Days)",
    description: "Customers with recorded interactions within the past 7 days.",
    source: "rule_based",
    matches: (p) =>
      p.engagement.recencyDays !== null && p.engagement.recencyDays <= 7,
  },
  {
    slug: "repeat_engaged",
    name: "Repeat Engaged",
    description: "Customers who have sent 5 or more inbound messages.",
    source: "rule_based",
    matches: (p) => p.engagement.inboundCount >= 5,
  },
  {
    slug: "memory_enriched",
    name: "Memory Enriched",
    description:
      "Customers with saved preferences, name, or assistant context notes.",
    source: "system_derived",
    matches: (p) =>
      Boolean(p.contact.displayName) ||
      p.preferences.length > 0 ||
      Boolean(p.memorySummary) ||
      p.metadataEntries.length > 0,
  },
  {
    slug: "needs_followup_30d",
    name: "Inactive (>30 Days)",
    description:
      "Previously engaged contacts with no recorded interaction in the last 30 days.",
    source: "rule_based",
    matches: (p) =>
      p.engagement.recencyDays !== null && p.engagement.recencyDays > 30,
  },
  {
    slug: "preference_concise",
    name: "Prefers Concise Replies",
    description:
      "Customers who explicitly requested short or concise assistant responses.",
    source: "system_derived",
    matches: (p) => p.engagement.responsePreference === "concise",
  },
  {
    slug: "preference_detailed",
    name: "Prefers Detailed Replies",
    description:
      "Customers who explicitly requested detailed explanations or examples.",
    source: "system_derived",
    matches: (p) => p.engagement.responsePreference === "detailed",
  },
];

export function evaluateProfileSegments(
  profile: UnifiedCustomerProfile,
  evaluatedAtIso: string,
): CustomerSegmentTag[] {
  return SEGMENT_DEFINITIONS.filter((def) => def.matches(profile)).map(
    (def) => ({
      id: `${profile.profileId}:${def.slug}`,
      slug: def.slug,
      name: def.name,
      description: def.description,
      source: def.source,
      matchedAt: evaluatedAtIso,
    }),
  );
}

export function summarizeSegmentDirectory(
  profiles: UnifiedCustomerProfile[],
): CustomerSegmentSummary[] {
  return SEGMENT_DEFINITIONS.map((def) => ({
    slug: def.slug,
    name: def.name,
    description: def.description,
    source: def.source,
    memberCount: profiles.filter((p) =>
      p.segments.some((tag) => tag.slug === def.slug),
    ).length,
  }));
}
