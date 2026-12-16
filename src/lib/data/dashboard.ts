import { parseCustomerMemory, type ParsedCustomerMemory } from "@/lib/customer-memory";
import { normalizeMessageRole } from "@/lib/formatters";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type {
  BusinessUserRecord,
  ClientSettingsRecord,
  CustomerMemoryRecord,
  WhatsappMessageRecord,
} from "@/types/database";

export interface RecentConversationSummary {
  waId: string;
  customerName: string | null;
  lastMessage: string;
  lastRole: "user" | "assistant" | "system";
  lastMessageAt: string;
  messageCount: number;
}

export interface OverviewMetricsData {
  totalConversations: number | null;
  totalCustomers: number | null;
  messagesReceived: number | null;
  messagesSent: number | null;
  memoryRecordCount: number;
  recentConversations: RecentConversationSummary[];
  clientSettings: ClientSettingsRecord | null;
  error: string | null;
}

export interface ConversationThread {
  waId: string;
  customerName: string | null;
  lastMessage: string;
  lastRole: "user" | "assistant" | "system";
  lastMessageAt: string;
  messageCount: number;
  messages: WhatsappMessageRecord[];
  memory: ParsedCustomerMemory | null;
}

export interface ConversationsPageData {
  threads: ConversationThread[];
  error: string | null;
}

export interface CustomerDirectoryItem {
  waId: string;
  customerName: string | null;
  preferences: string[];
  summary: string | null;
  rawMemoryText: string | null;
  metadataEntries: Array<{ key: string; value: string }>;
  lastInteraction: string;
  messageCount: number;
  inboundCount: number;
  outboundCount: number;
  memoryUpdatedAt: string | null;
}

export interface CustomersPageData {
  customers: CustomerDirectoryItem[];
  memoryOnlyCount: number;
  error: string | null;
}

const INBOUND_ROLES = ["user", "User", "customer", "inbound", "human"];
const OUTBOUND_ROLES = ["assistant", "Assistant", "ai", "bot", "model", "outbound"];

function buildMemoryMap(
  records: CustomerMemoryRecord[],
): Map<string, ParsedCustomerMemory> {
  const map = new Map<string, ParsedCustomerMemory>();
  for (const record of records) {
    if (!map.has(record.wa_id)) {
      map.set(record.wa_id, parseCustomerMemory(record));
    }
  }
  return map;
}

/**
 * Fetches overview metrics, recent conversation threads, and assistant settings
 * strictly scoped to the verified `clientId`.
 */
export async function getOverviewData(
  clientId: string,
): Promise<OverviewMetricsData> {
  const supabase = await createServerSupabaseClient();

  const [
    receivedRes,
    sentRes,
    messagesRes,
    memoryRes,
    settingsRes,
  ] = await Promise.all([
    supabase
      .from("whatsapp_messages")
      .select("wa_id", { count: "exact", head: true })
      .eq("client_id", clientId)
      .in("role", INBOUND_ROLES),
    supabase
      .from("whatsapp_messages")
      .select("wa_id", { count: "exact", head: true })
      .eq("client_id", clientId)
      .in("role", OUTBOUND_ROLES),
    supabase
      .from("whatsapp_messages")
      .select("client_id, wa_id, role, content, wa_message_id, created_at")
      .eq("client_id", clientId)
      .order("created_at", { ascending: false })
      .limit(2000),
    supabase
      .from("customer_memory")
      .select("id, client_id, wa_id, memory, metadata, created_at, updated_at")
      .eq("client_id", clientId),
    supabase
      .from("client_settings")
      .select(
        "client_id, business_type, response_scope, fallback_message, enabled_features, settings, created_at, updated_at",
      )
      .eq("client_id", clientId)
      .maybeSingle(),
  ]);

  const firstError =
    receivedRes.error ??
    sentRes.error ??
    messagesRes.error ??
    memoryRes.error ??
    settingsRes.error;

  if (firstError) {
    return {
      totalConversations: null,
      totalCustomers: null,
      messagesReceived: null,
      messagesSent: null,
      memoryRecordCount: 0,
      recentConversations: [],
      clientSettings: null,
      error: firstError.message,
    };
  }

  const messages = messagesRes.data ?? [];
  const memoryRows = memoryRes.data ?? [];
  const memoryByWaId = buildMemoryMap(memoryRows);

  const grouped = new Map<
    string,
    { latest: WhatsappMessageRecord; count: number }
  >();

  for (const msg of messages) {
    const existing = grouped.get(msg.wa_id);
    if (!existing) {
      grouped.set(msg.wa_id, { latest: msg, count: 1 });
    } else {
      existing.count += 1;
    }
  }

  const recentConversations: RecentConversationSummary[] = Array.from(
    grouped.entries(),
  )
    .slice(0, 6)
    .map(([waId, info]) => {
      const mem = memoryByWaId.get(waId);
      return {
        waId,
        customerName: mem?.customerName ?? null,
        lastMessage: info.latest.content?.trim() || "(Empty message)",
        lastRole: normalizeMessageRole(info.latest.role),
        lastMessageAt: info.latest.created_at,
        messageCount: info.count,
      };
    });

  const distinctWaIds = grouped.size;

  return {
    totalConversations: distinctWaIds,
    totalCustomers: distinctWaIds,
    messagesReceived: receivedRes.count ?? 0,
    messagesSent: sentRes.count ?? 0,
    memoryRecordCount: memoryRows.length,
    recentConversations,
    clientSettings: settingsRes.data ?? null,
    error: null,
  };
}

/**
 * Fetches read-only WhatsApp conversations grouped by `wa_id` for the verified business.
 */
export async function getConversationsData(
  clientId: string,
): Promise<ConversationsPageData> {
  const supabase = await createServerSupabaseClient();

  const [messagesRes, memoryRes] = await Promise.all([
    supabase
      .from("whatsapp_messages")
      .select("client_id, wa_id, role, content, wa_message_id, created_at")
      .eq("client_id", clientId)
      .order("created_at", { ascending: false })
      .limit(2000),
    supabase
      .from("customer_memory")
      .select("id, client_id, wa_id, memory, metadata, created_at, updated_at")
      .eq("client_id", clientId),
  ]);

  const error = messagesRes.error ?? memoryRes.error;
  if (error) {
    return { threads: [], error: error.message };
  }

  const messages = messagesRes.data ?? [];
  const memoryByWaId = buildMemoryMap(memoryRes.data ?? []);
  const grouped = new Map<string, WhatsappMessageRecord[]>();

  // Messages arrive descending; iterate backward so each thread's array is chronological.
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const msg = messages[i];
    const bucket = grouped.get(msg.wa_id);
    if (bucket) {
      bucket.push(msg);
    } else {
      grouped.set(msg.wa_id, [msg]);
    }
  }

  const threads: ConversationThread[] = Array.from(grouped.entries()).map(
    ([waId, threadMessages]) => {
      const latest = threadMessages[threadMessages.length - 1];
      const memory = memoryByWaId.get(waId) ?? null;
      return {
        waId,
        customerName: memory?.customerName ?? null,
        lastMessage: latest?.content?.trim() || "(Empty message)",
        lastRole: normalizeMessageRole(latest?.role),
        lastMessageAt: latest?.created_at ?? "",
        messageCount: threadMessages.length,
        messages: threadMessages,
        memory,
      };
    },
  );

  threads.sort(
    (a, b) =>
      new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime(),
  );

  return { threads, error: null };
}

/**
 * Fetches distinct customers from `whatsapp_messages` enriched with `customer_memory`.
 */
export async function getCustomersData(
  clientId: string,
): Promise<CustomersPageData> {
  const supabase = await createServerSupabaseClient();

  const [messagesRes, memoryRes] = await Promise.all([
    supabase
      .from("whatsapp_messages")
      .select("wa_id, role, created_at")
      .eq("client_id", clientId)
      .order("created_at", { ascending: false })
      .limit(5000),
    supabase
      .from("customer_memory")
      .select("id, client_id, wa_id, memory, metadata, created_at, updated_at")
      .eq("client_id", clientId),
  ]);

  const error = messagesRes.error ?? memoryRes.error;
  if (error) {
    return { customers: [], memoryOnlyCount: 0, error: error.message };
  }

  const messages = messagesRes.data ?? [];
  const memoryRows = memoryRes.data ?? [];
  const memoryByWaId = buildMemoryMap(memoryRows);

  const statsByWaId = new Map<
    string,
    {
      lastInteraction: string;
      messageCount: number;
      inboundCount: number;
      outboundCount: number;
    }
  >();

  for (const msg of messages) {
    const role = normalizeMessageRole(msg.role);
    const existing = statsByWaId.get(msg.wa_id);
    if (!existing) {
      statsByWaId.set(msg.wa_id, {
        lastInteraction: msg.created_at,
        messageCount: 1,
        inboundCount: role === "user" ? 1 : 0,
        outboundCount: role === "assistant" ? 1 : 0,
      });
    } else {
      existing.messageCount += 1;
      if (role === "user") existing.inboundCount += 1;
      if (role === "assistant") existing.outboundCount += 1;
    }
  }

  const customers: CustomerDirectoryItem[] = Array.from(
    statsByWaId.entries(),
  ).map(([waId, stats]) => {
    const parsed = memoryByWaId.get(waId);
    return {
      waId,
      customerName: parsed?.customerName ?? null,
      preferences: parsed?.preferences ?? [],
      summary: parsed?.summary ?? null,
      rawMemoryText: parsed?.rawMemoryText ?? null,
      metadataEntries: parsed?.metadataEntries ?? [],
      lastInteraction: stats.lastInteraction,
      messageCount: stats.messageCount,
      inboundCount: stats.inboundCount,
      outboundCount: stats.outboundCount,
      memoryUpdatedAt: parsed?.updatedAt ?? null,
    };
  });

  const memoryOnlyCount = memoryRows.filter(
    (row) => !statsByWaId.has(row.wa_id),
  ).length;

  return {
    customers,
    memoryOnlyCount,
    error: null,
  };
}

/**
 * Reads the active business's `client_settings` row if present.
 */
export async function getClientSettingsData(clientId: string): Promise<{
  settings: ClientSettingsRecord | null;
  error: string | null;
}> {
  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase
    .from("client_settings")
    .select(
      "client_id, business_type, response_scope, fallback_message, enabled_features, settings, created_at, updated_at",
    )
    .eq("client_id", clientId)
    .maybeSingle();

  return {
    settings: data ?? null,
    error: error?.message ?? null,
  };
}

/**
 * Reads `business_users` records visible under RLS for the active business.
 */
export async function getBusinessMembersData(clientId: string): Promise<{
  members: BusinessUserRecord[];
  error: string | null;
}> {
  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase
    .from("business_users")
    .select("id, user_id, client_id, role, created_at")
    .eq("client_id", clientId)
    .order("created_at", { ascending: true });

  return {
    members: data ?? [],
    error: error?.message ?? null,
  };
}
