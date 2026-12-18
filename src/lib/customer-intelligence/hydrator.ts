import { parseCustomerMemory } from "@/lib/customer-memory";
import { normalizeMessageRole } from "@/lib/formatters";
import type {
  CustomerMemoryRecord,
  WhatsappMessageRecord,
} from "@/types/database";
import { normalizePhoneE164, normalizeWaId } from "./identity";
import { evaluateProfileSegments, summarizeSegmentDirectory } from "./segments";
import type {
  CustomerIdentityLink,
  CustomerSegmentSummary,
  UnifiedCustomerEvent,
  UnifiedCustomerProfile,
} from "./types";

function extractResponsePreference(
  metadata: CustomerMemoryRecord["metadata"],
): "concise" | "detailed" | null {
  if (!metadata || typeof metadata !== "object") return null;
  const commPrefs = metadata.communication_preferences;
  if (!commPrefs || typeof commPrefs !== "object" || Array.isArray(commPrefs)) {
    return null;
  }
  const style = (commPrefs as Record<string, unknown>).response_style;
  if (style === "concise" || style === "detailed") return style;
  return null;
}

function computeRecencyDays(
  lastInteractionIso: string | null,
  referenceMs: number,
): number | null {
  if (!lastInteractionIso) return null;
  const ts = Date.parse(lastInteractionIso);
  if (!Number.isFinite(ts)) return null;
  const diffDays = Math.floor(Math.max(0, referenceMs - ts) / 86_400_000);
  return diffDays;
}

export interface HydratedCustomerIntelligence {
  profiles: UnifiedCustomerProfile[];
  segments: CustomerSegmentSummary[];
  recentEvents: UnifiedCustomerEvent[];
  memoryOnlyCount: number;
  active7dCount: number;
  inactive30dCount: number;
  repeatEngagedCount: number;
}

/**
 * Hydrates a unified multi-channel customer model from existing live WhatsApp
 * message history and `customer_memory` records for a single verified `clientId`.
 */
export function hydrateCustomerIntelligenceFromWhatsApp(params: {
  clientId: string;
  messages: WhatsappMessageRecord[];
  memoryRecords: CustomerMemoryRecord[];
  referenceTimeMs?: number;
}): HydratedCustomerIntelligence {
  const referenceMs = params.referenceTimeMs ?? Date.now();
  const evaluatedAtIso = new Date(referenceMs).toISOString();

  const memoryMap = new Map<string, CustomerMemoryRecord>();
  for (const record of params.memoryRecords) {
    if (record.client_id !== params.clientId) continue;
    if (!memoryMap.has(record.wa_id)) {
      memoryMap.set(record.wa_id, record);
    }
  }

  const messagesByWaId = new Map<string, WhatsappMessageRecord[]>();
  for (const msg of params.messages) {
    if (msg.client_id !== params.clientId) continue;
    const bucket = messagesByWaId.get(msg.wa_id);
    if (bucket) {
      bucket.push(msg);
    } else {
      messagesByWaId.set(msg.wa_id, [msg]);
    }
  }

  const allWaIds = new Set<string>([
    ...messagesByWaId.keys(),
    ...memoryMap.keys(),
  ]);

  let memoryOnlyCount = 0;
  const profiles: UnifiedCustomerProfile[] = [];
  const allEvents: UnifiedCustomerEvent[] = [];

  for (const waId of allWaIds) {
    const rawMessages = messagesByWaId.get(waId) ?? [];
    if (rawMessages.length === 0) {
      memoryOnlyCount += 1;
    }

    // Sort chronologically ascending per thread.
    const sortedMsgs = [...rawMessages].sort(
      (a, b) =>
        new Date(a.created_at).getTime() - new Date(b.created_at).getTime(),
    );

    const memRecord = memoryMap.get(waId);
    const parsedMem = parseCustomerMemory(memRecord);
    const responsePreference = extractResponsePreference(
      memRecord?.metadata ?? null,
    );

    let inboundCount = 0;
    let outboundCount = 0;
    for (const msg of sortedMsgs) {
      const role = normalizeMessageRole(msg.role);
      if (role === "user") inboundCount += 1;
      else if (role === "assistant") outboundCount += 1;
    }

    const firstMsg = sortedMsgs[0] ?? null;
    const latestMsg = sortedMsgs[sortedMsgs.length - 1] ?? null;
    const firstInteractionAt =
      firstMsg?.created_at ?? memRecord?.created_at ?? null;
    const lastInteractionAt =
      latestMsg?.created_at ??
      memRecord?.updated_at ??
      memRecord?.created_at ??
      null;

    const normalizedWa = normalizeWaId(waId) ?? waId;
    const normalizedPhone = normalizePhoneE164(waId);
    const profileId = `wa:${params.clientId}:${normalizedWa}`;

    const identities: CustomerIdentityLink[] = [
      {
        id: `${profileId}:whatsapp_wa_id:${normalizedWa}`,
        clientId: params.clientId,
        customerProfileId: profileId,
        identityType: "whatsapp_wa_id",
        normalizedValue: normalizedWa,
        rawValue: waId,
        provider: "whatsapp",
        verified: true,
        confidence: "deterministic",
        firstSeenAt: firstInteractionAt ?? evaluatedAtIso,
        lastSeenAt: lastInteractionAt ?? evaluatedAtIso,
      },
    ];

    if (normalizedPhone) {
      identities.push({
        id: `${profileId}:phone_e164:${normalizedPhone}`,
        clientId: params.clientId,
        customerProfileId: profileId,
        identityType: "phone_e164",
        normalizedValue: normalizedPhone,
        rawValue: waId,
        provider: "whatsapp",
        verified: true,
        confidence: "deterministic",
        firstSeenAt: firstInteractionAt ?? evaluatedAtIso,
        lastSeenAt: lastInteractionAt ?? evaluatedAtIso,
      });
    }

    const profileEvents: UnifiedCustomerEvent[] = sortedMsgs
      .slice(-25)
      .reverse()
      .map((msg, idx) => {
        const role = normalizeMessageRole(msg.role);
        return {
          id: `${profileId}:msg:${msg.wa_message_id ?? msg.created_at}:${idx}`,
          clientId: params.clientId,
          customerProfileId: profileId,
          channel: "whatsapp",
          provider: "whatsapp_cloud_api",
          eventType: role === "assistant" ? "message.outbound" : "message.inbound",
          title:
            role === "assistant"
              ? "AI Assistant reply sent"
              : role === "user"
                ? "Customer message received"
                : "System event",
          description: msg.content?.trim() || "(Empty message)",
          occurredAt: msg.created_at,
          sourceRecordId: msg.wa_message_id ?? null,
        };
      });

    if (memRecord?.updated_at) {
      profileEvents.push({
        id: `${profileId}:mem:${memRecord.id}`,
        clientId: params.clientId,
        customerProfileId: profileId,
        channel: "whatsapp",
        provider: "clientweb_ai_memory",
        eventType: "memory.updated",
        title: "Customer memory updated",
        description:
          parsedMem.summary ??
          (parsedMem.preferences.length > 0
            ? `Saved preferences: ${parsedMem.preferences.slice(0, 3).join(", ")}`
            : "Customer profile context refreshed"),
        occurredAt: memRecord.updated_at,
        sourceRecordId: memRecord.id,
      });
    }

    profileEvents.sort(
      (a, b) =>
        new Date(b.occurredAt).getTime() - new Date(a.occurredAt).getTime(),
    );

    allEvents.push(...profileEvents.slice(0, 10));

    const latestRole = latestMsg ? normalizeMessageRole(latestMsg.role) : null;

    const baseProfile: UnifiedCustomerProfile = {
      profileId,
      clientId: params.clientId,
      contact: {
        displayName: parsedMem.customerName,
        firstName: parsedMem.customerName?.split(/\s+/)[0] ?? null,
        lastName:
          parsedMem.customerName && parsedMem.customerName.includes(" ")
            ? parsedMem.customerName.split(/\s+/).slice(1).join(" ")
            : null,
        primaryPhoneE164: normalizedPhone,
        whatsappWaId: normalizedWa,
        primaryEmail: null,
        locale: null,
        timezone: null,
      },
      identities,
      channels: ["whatsapp"],
      conversations:
        sortedMsgs.length > 0
          ? [
              {
                channel: "whatsapp",
                threadKey: waId,
                messageCount: sortedMsgs.length,
                inboundCount,
                outboundCount,
                lastMessageAt: latestMsg?.created_at ?? null,
                lastMessagePreview: latestMsg?.content?.trim() || "(Empty message)",
                lastRole: latestRole,
              },
            ]
          : [],
      preferences: parsedMem.preferences,
      memorySummary: parsedMem.summary,
      rawMemoryText: parsedMem.rawMemoryText,
      metadataEntries: parsedMem.metadataEntries,
      events: profileEvents,
      purchaseHistory: null,
      segments: [],
      engagement: {
        totalInteractions: sortedMsgs.length,
        inboundCount,
        outboundCount,
        firstInteractionAt,
        lastInteractionAt,
        recencyDays: computeRecencyDays(lastInteractionAt, referenceMs),
        responsePreference,
      },
      memoryUpdatedAt: parsedMem.updatedAt,
    };

    baseProfile.segments = evaluateProfileSegments(baseProfile, evaluatedAtIso);
    profiles.push(baseProfile);
  }

  profiles.sort((a, b) => {
    const tsA = a.engagement.lastInteractionAt
      ? new Date(a.engagement.lastInteractionAt).getTime()
      : 0;
    const tsB = b.engagement.lastInteractionAt
      ? new Date(b.engagement.lastInteractionAt).getTime()
      : 0;
    return tsB - tsA;
  });

  allEvents.sort(
    (a, b) =>
      new Date(b.occurredAt).getTime() - new Date(a.occurredAt).getTime(),
  );

  const segments = summarizeSegmentDirectory(profiles);

  return {
    profiles,
    segments,
    recentEvents: allEvents.slice(0, 60),
    memoryOnlyCount,
    active7dCount:
      segments.find((s) => s.slug === "active_7d")?.memberCount ?? 0,
    inactive30dCount:
      segments.find((s) => s.slug === "needs_followup_30d")?.memberCount ?? 0,
    repeatEngagedCount:
      segments.find((s) => s.slug === "repeat_engaged")?.memberCount ?? 0,
  };
}
