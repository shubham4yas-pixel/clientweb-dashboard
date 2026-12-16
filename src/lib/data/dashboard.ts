import { connection } from "next/server";
import { getWorkspaceContext, type WorkspaceMembership } from "@/lib/auth/workspace";
import { parseCustomerMemory, type ParsedCustomerMemory } from "@/lib/customer-memory";
import { maskUserId, normalizeMessageRole } from "@/lib/formatters";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type {
  ClientSettingsRecord,
  CustomerMemoryRecord,
  WhatsappMessageRecord,
} from "@/types/database";

const PAGE_SIZE = 1000;
const MAX_MESSAGE_ROWS = 50000;
const MAX_MEMORY_ROWS = 10000;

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
  isTruncated: boolean;
  totalMessageCount: number | null;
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
  isTruncated: boolean;
  totalMessageCount: number | null;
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
  isTruncated: boolean;
  totalMessageCount: number | null;
  error: string | null;
}

export interface AiAssistantConfigData {
  aiInstructions: string;
  settings: ClientSettingsRecord | null;
  error: string | null;
}

export interface BusinessMemberSummary {
  id: string;
  maskedUserId: string;
  role: string;
  createdAt: string;
  isCurrentUser: boolean;
}

/**
 * Defence-in-depth workspace membership check for data access helpers.
 * Uses the request-memoized `getWorkspaceContext()` so verified server renders
 * incur no additional `business_users` queries.
 */
async function verifyScopedBusinessMembership(
  clientId: string,
): Promise<
  | { ok: true; membership: WorkspaceMembership }
  | { ok: false; error: string }
> {
  const normalizedClientId =
    typeof clientId === "string" ? clientId.trim() : "";
  if (!normalizedClientId || normalizedClientId.length > 128) {
    return {
      ok: false,
      error: "Invalid business workspace identifier.",
    };
  }

  const workspace = await getWorkspaceContext();
  if (workspace.membershipError) {
    return {
      ok: false,
      error: workspace.membershipError,
    };
  }

  const membership = workspace.memberships.find(
    (item) => item.clientId === normalizedClientId,
  );
  if (!membership) {
    console.error("[dashboard] Blocked unauthorized workspace query attempt.");
    return {
      ok: false,
      error: "You do not have access to the requested business workspace.",
    };
  }

  return { ok: true, membership };
}

const INBOUND_ROLES = ["user", "User", "customer", "inbound", "human"];
const OUTBOUND_ROLES = ["assistant", "Assistant", "ai", "bot", "model", "outbound"];

async function paginateScopedQuery<T>(
  fetchPage: (
    from: number,
    to: number,
    withCount: boolean,
  ) => PromiseLike<{
    data: T[] | null;
    count: number | null;
    error: { message: string } | null;
  }>,
  maxRows: number,
): Promise<{
  rows: T[];
  totalCount: number | null;
  isTruncated: boolean;
  error: string | null;
}> {
  const rows: T[] = [];
  let totalCount: number | null = null;
  let from = 0;

  while (rows.length < maxRows) {
    const to = Math.min(from + PAGE_SIZE - 1, maxRows - 1);
    const res = await fetchPage(from, to, from === 0);

    if (res.error) {
      return {
        rows: [],
        totalCount: null,
        isTruncated: false,
        error: res.error.message,
      };
    }

    if (from === 0 && typeof res.count === "number") {
      totalCount = res.count;
    }

    const batch = res.data ?? [];
    rows.push(...batch);

    if (batch.length < PAGE_SIZE) {
      break;
    }
    if (totalCount !== null && rows.length >= totalCount) {
      break;
    }
    from += PAGE_SIZE;
  }

  const isTruncated =
    totalCount !== null ? rows.length < totalCount : rows.length >= maxRows;

  return {
    rows,
    totalCount,
    isTruncated,
    error: null,
  };
}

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

async function fetchScopedCustomerMemory(clientId: string) {
  const supabase = await createServerSupabaseClient();
  return paginateScopedQuery<CustomerMemoryRecord>(
    (from, to, withCount) =>
      supabase
        .from("customer_memory")
        .select(
          "id, client_id, wa_id, memory, metadata, created_at, updated_at",
          withCount ? { count: "exact" } : undefined,
        )
        .eq("client_id", clientId)
        .order("updated_at", { ascending: false })
        .order("created_at", { ascending: false })
        .range(from, to),
    MAX_MEMORY_ROWS,
  );
}

/**
 * Fetches overview metrics, recent conversation threads, and assistant settings
 * strictly scoped to the verified `clientId`.
 */
export async function getOverviewData(
  clientId: string,
): Promise<OverviewMetricsData> {
  await connection();
  const auth = await verifyScopedBusinessMembership(clientId);
  if (!auth.ok) {
    return {
      totalConversations: null,
      totalCustomers: null,
      messagesReceived: null,
      messagesSent: null,
      memoryRecordCount: 0,
      recentConversations: [],
      clientSettings: null,
      isTruncated: false,
      totalMessageCount: null,
      error: auth.error,
    };
  }

  const verifiedClientId = auth.membership.clientId;
  const supabase = await createServerSupabaseClient();

  const [
    receivedRes,
    sentRes,
    messagesResult,
    memoryResult,
    settingsRes,
  ] = await Promise.all([
    supabase
      .from("whatsapp_messages")
      .select("wa_id", { count: "exact", head: true })
      .eq("client_id", verifiedClientId)
      .in("role", INBOUND_ROLES),
    supabase
      .from("whatsapp_messages")
      .select("wa_id", { count: "exact", head: true })
      .eq("client_id", verifiedClientId)
      .in("role", OUTBOUND_ROLES),
    paginateScopedQuery<WhatsappMessageRecord>(
      (from, to, withCount) =>
        supabase
          .from("whatsapp_messages")
          .select(
            "client_id, wa_id, role, content, wa_message_id, created_at",
            withCount ? { count: "exact" } : undefined,
          )
          .eq("client_id", verifiedClientId)
          .order("created_at", { ascending: false })
          .range(from, to),
      MAX_MESSAGE_ROWS,
    ),
    fetchScopedCustomerMemory(verifiedClientId),
    supabase
      .from("client_settings")
      .select(
        "client_id, business_type, response_scope, fallback_message, enabled_features, settings, created_at, updated_at",
      )
      .eq("client_id", verifiedClientId)
      .maybeSingle(),
  ]);

  const rawError =
    receivedRes.error?.message ??
    sentRes.error?.message ??
    messagesResult.error ??
    memoryResult.error ??
    settingsRes.error?.message;

  if (rawError) {
    console.error("[dashboard] getOverviewData failed:", rawError);
    return {
      totalConversations: null,
      totalCustomers: null,
      messagesReceived: null,
      messagesSent: null,
      memoryRecordCount: 0,
      recentConversations: [],
      clientSettings: null,
      isTruncated: false,
      totalMessageCount: null,
      error: "Unable to load workspace metrics. Please try again.",
    };
  }

  const messages = messagesResult.rows;
  const memoryByWaId = buildMemoryMap(memoryResult.rows);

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
    memoryRecordCount: memoryByWaId.size,
    recentConversations,
    clientSettings: settingsRes.data ?? null,
    isTruncated: messagesResult.isTruncated || memoryResult.isTruncated,
    totalMessageCount: messagesResult.totalCount,
    error: null,
  };
}

/**
 * Fetches read-only WhatsApp conversations grouped by `wa_id` for the verified business.
 */
export async function getConversationsData(
  clientId: string,
): Promise<ConversationsPageData> {
  await connection();
  const auth = await verifyScopedBusinessMembership(clientId);
  if (!auth.ok) {
    return {
      threads: [],
      isTruncated: false,
      totalMessageCount: null,
      error: auth.error,
    };
  }

  const verifiedClientId = auth.membership.clientId;
  const supabase = await createServerSupabaseClient();

  const [messagesResult, memoryResult] = await Promise.all([
    paginateScopedQuery<WhatsappMessageRecord>(
      (from, to, withCount) =>
        supabase
          .from("whatsapp_messages")
          .select(
            "client_id, wa_id, role, content, wa_message_id, created_at",
            withCount ? { count: "exact" } : undefined,
          )
          .eq("client_id", verifiedClientId)
          .order("created_at", { ascending: false })
          .range(from, to),
      MAX_MESSAGE_ROWS,
    ),
    fetchScopedCustomerMemory(verifiedClientId),
  ]);

  const rawError = messagesResult.error ?? memoryResult.error;
  if (rawError) {
    console.error("[dashboard] getConversationsData failed:", rawError);
    return {
      threads: [],
      isTruncated: false,
      totalMessageCount: null,
      error: "Unable to load conversations. Please try again.",
    };
  }

  const messages = messagesResult.rows;
  const memoryByWaId = buildMemoryMap(memoryResult.rows);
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

  return {
    threads,
    isTruncated: messagesResult.isTruncated || memoryResult.isTruncated,
    totalMessageCount: messagesResult.totalCount,
    error: null,
  };
}

/**
 * Fetches distinct customers from `whatsapp_messages` enriched with `customer_memory`.
 */
export async function getCustomersData(
  clientId: string,
): Promise<CustomersPageData> {
  await connection();
  const auth = await verifyScopedBusinessMembership(clientId);
  if (!auth.ok) {
    return {
      customers: [],
      memoryOnlyCount: 0,
      isTruncated: false,
      totalMessageCount: null,
      error: auth.error,
    };
  }

  const verifiedClientId = auth.membership.clientId;
  const supabase = await createServerSupabaseClient();

  const [messagesResult, memoryResult] = await Promise.all([
    paginateScopedQuery<Pick<WhatsappMessageRecord, "wa_id" | "role" | "created_at">>(
      (from, to, withCount) =>
        supabase
          .from("whatsapp_messages")
          .select("wa_id, role, created_at", withCount ? { count: "exact" } : undefined)
          .eq("client_id", verifiedClientId)
          .order("created_at", { ascending: false })
          .range(from, to),
      MAX_MESSAGE_ROWS,
    ),
    fetchScopedCustomerMemory(verifiedClientId),
  ]);

  const rawError = messagesResult.error ?? memoryResult.error;
  if (rawError) {
    console.error("[dashboard] getCustomersData failed:", rawError);
    return {
      customers: [],
      memoryOnlyCount: 0,
      isTruncated: false,
      totalMessageCount: null,
      error: "Unable to load customer records. Please try again.",
    };
  }

  const messages = messagesResult.rows;
  const memoryByWaId = buildMemoryMap(memoryResult.rows);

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

  let memoryOnlyCount = 0;
  for (const waId of memoryByWaId.keys()) {
    if (!statsByWaId.has(waId)) {
      memoryOnlyCount += 1;
    }
  }

  return {
    customers,
    memoryOnlyCount,
    isTruncated: messagesResult.isTruncated || memoryResult.isTruncated,
    totalMessageCount: messagesResult.totalCount,
    error: null,
  };
}

/**
 * Fetches full AI Assistant configuration (`clients.ai_instructions` + `client_settings`)
 * solely for the AI Assistant settings page.
 */
export async function getAiAssistantConfigData(
  clientId: string,
): Promise<AiAssistantConfigData> {
  await connection();
  const auth = await verifyScopedBusinessMembership(clientId);
  if (!auth.ok) {
    return {
      aiInstructions: "",
      settings: null,
      error: auth.error,
    };
  }

  const verifiedClientId = auth.membership.clientId;
  const supabase = await createServerSupabaseClient();
  const [clientRes, settingsRes] = await Promise.all([
    supabase
      .from("clients")
      .select("ai_instructions")
      .eq("id", verifiedClientId)
      .maybeSingle(),
    supabase
      .from("client_settings")
      .select(
        "client_id, business_type, response_scope, fallback_message, enabled_features, settings, created_at, updated_at",
      )
      .eq("client_id", verifiedClientId)
      .maybeSingle(),
  ]);

  const rawError = clientRes.error?.message ?? settingsRes.error?.message;
  if (rawError) {
    console.error("[dashboard] getAiAssistantConfigData failed:", rawError);
    return {
      aiInstructions: "",
      settings: null,
      error: "Unable to load AI Assistant settings. Please try again.",
    };
  }

  return {
    aiInstructions: clientRes.data?.ai_instructions ?? "",
    settings: settingsRes.data ?? null,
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
  await connection();
  const auth = await verifyScopedBusinessMembership(clientId);
  if (!auth.ok) {
    return {
      settings: null,
      error: auth.error,
    };
  }

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase
    .from("client_settings")
    .select(
      "client_id, business_type, response_scope, fallback_message, enabled_features, settings, created_at, updated_at",
    )
    .eq("client_id", auth.membership.clientId)
    .maybeSingle();

  if (error) {
    console.error("[dashboard] getClientSettingsData failed:", error.message);
    return {
      settings: null,
      error: "Unable to load workspace settings. Please try again.",
    };
  }

  return {
    settings: data ?? null,
    error: null,
  };
}

/**
 * Reads `business_users` records visible under RLS for the active business and
 * transforms user identifiers on the server before crossing into client props.
 */
export async function getBusinessMembersData(clientId: string): Promise<{
  members: BusinessMemberSummary[];
  error: string | null;
}> {
  await connection();
  const auth = await verifyScopedBusinessMembership(clientId);
  if (!auth.ok) {
    return {
      members: [],
      error: auth.error,
    };
  }

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase
    .from("business_users")
    .select("id, user_id, role, created_at")
    .eq("client_id", auth.membership.clientId)
    .order("created_at", { ascending: true });

  if (error) {
    console.error("[dashboard] getBusinessMembersData failed:", error.message);
    return {
      members: [],
      error: "Unable to load team memberships. Please try again.",
    };
  }

  return {
    members: (data ?? []).map((member) => ({
      id: member.id,
      maskedUserId: maskUserId(member.user_id),
      role: member.role,
      createdAt: member.created_at,
      isCurrentUser: member.user_id === auth.membership.userId,
    })),
    error: null,
  };
}
