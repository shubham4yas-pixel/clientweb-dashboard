import { connection } from "next/server";
import {
  getWorkspaceContext,
  type WorkspaceMembership,
} from "@/lib/auth/workspace";
import {
  hydrateCustomerIntelligenceFromWhatsApp,
  type HydratedCustomerIntelligence,
} from "@/lib/customer-intelligence/hydrator";
import type {
  CustomerSegmentSummary,
  UnifiedCustomerEvent,
  UnifiedCustomerProfile,
} from "@/lib/customer-intelligence/types";
import { normalizeMessageRole } from "@/lib/formatters";
import { getWorkspaceIntegrationStates } from "@/lib/integrations/registry";
import type { IntegrationConnectionSummary } from "@/lib/integrations/types";
import {
  AUTOMATION_TRIGGER_CATALOG,
  RETENTION_WORKFLOW_TEMPLATES,
} from "@/lib/retention/foundation";
import type {
  AutomationRunSummary,
  AutomationWorkflowDefinition,
} from "@/lib/retention/types";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type {
  CustomerMemoryRecord,
  WhatsappMessageRecord,
} from "@/types/database";

const PAGE_SIZE = 1000;
const MAX_MESSAGE_ROWS = 50000;
const MAX_MEMORY_ROWS = 10000;

export interface DailyActivityPoint {
  dateKey: string;
  label: string;
  inbound: number;
  outbound: number;
  activeCustomers: number;
}

export interface AnalyticsOverviewData {
  totalCustomers: number;
  totalMessages: number;
  inboundMessages: number;
  outboundMessages: number;
  responseRatePercent: number | null;
  memoryCoveragePercent: number;
  active7dCustomers: number;
  inactive30dCustomers: number;
  repeatEngagedCustomers: number;
  hasCommerceSource: boolean;
  dailySeries: DailyActivityPoint[];
  segments: CustomerSegmentSummary[];
  isTruncated: boolean;
  totalMessageCount: number | null;
  error: string | null;
}

export interface CustomerIntelligencePageData {
  intelligence: HydratedCustomerIntelligence;
  isTruncated: boolean;
  totalMessageCount: number | null;
  error: string | null;
}

export interface EngagementHubData {
  recentEvents: UnifiedCustomerEvent[];
  totalThreads: number;
  totalMessages: number;
  inboundMessages: number;
  outboundMessages: number;
  whatsappConnected: boolean;
  whatsappPhoneNumberId: string | null;
  isTruncated: boolean;
  totalMessageCount: number | null;
  error: string | null;
}

export interface IntegrationsPageData {
  integrations: IntegrationConnectionSummary[];
  connectedCount: number;
  plannedCount: number;
  canManage: boolean;
}

export interface RetentionCentreData {
  workflows: AutomationWorkflowDefinition[];
  runs: AutomationRunSummary[];
  triggers: typeof AUTOMATION_TRIGGER_CATALOG;
  templates: typeof RETENTION_WORKFLOW_TEMPLATES;
  eligibleInactiveCount: number;
  repeatEngagedCount: number;
  whatsappConnected: boolean;
  engineSchemaReady: boolean;
  error: string | null;
}

async function verifyMembership(
  clientId: string,
): Promise<
  | { ok: true; membership: WorkspaceMembership }
  | { ok: false; error: string }
> {
  const normalized = typeof clientId === "string" ? clientId.trim() : "";
  if (!normalized || normalized.length > 128) {
    return { ok: false, error: "Invalid business workspace identifier." };
  }

  const workspace = await getWorkspaceContext();
  if (workspace.membershipError) {
    return { ok: false, error: workspace.membershipError };
  }

  const membership = workspace.memberships.find(
    (item) => item.clientId === normalized,
  );
  if (!membership) {
    return {
      ok: false,
      error: "You do not have access to the requested business workspace.",
    };
  }

  return { ok: true, membership };
}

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

    if (batch.length < PAGE_SIZE) break;
    if (totalCount !== null && rows.length >= totalCount) break;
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

async function fetchWorkspaceMessagesAndMemory(verifiedClientId: string): Promise<{
  messages: WhatsappMessageRecord[];
  memoryRecords: CustomerMemoryRecord[];
  isTruncated: boolean;
  totalMessageCount: number | null;
  error: string | null;
}> {
  const supabase = await createServerSupabaseClient();

  const [messagesRes, memoryRes] = await Promise.all([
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
    paginateScopedQuery<CustomerMemoryRecord>(
      (from, to, withCount) =>
        supabase
          .from("customer_memory")
          .select(
            "id, client_id, wa_id, memory, metadata, created_at, updated_at",
            withCount ? { count: "exact" } : undefined,
          )
          .eq("client_id", verifiedClientId)
          .order("updated_at", { ascending: false })
          .order("created_at", { ascending: false })
          .range(from, to),
      MAX_MEMORY_ROWS,
    ),
  ]);

  const rawError = messagesRes.error ?? memoryRes.error;
  if (rawError) {
    console.error("[retention-platform] Scoped data load failed:", rawError);
    return {
      messages: [],
      memoryRecords: [],
      isTruncated: false,
      totalMessageCount: null,
      error: "Unable to load workspace intelligence data right now.",
    };
  }

  return {
    messages: messagesRes.rows,
    memoryRecords: memoryRes.rows,
    isTruncated: messagesRes.isTruncated || memoryRes.isTruncated,
    totalMessageCount: messagesRes.totalCount,
    error: null,
  };
}

/**
 * Loads unified Customer Intelligence profiles, segments, and cross-channel events
 * hydrated from the verified business workspace's real records.
 */
export async function getCustomerIntelligenceData(
  clientId: string,
): Promise<CustomerIntelligencePageData> {
  await connection();
  const auth = await verifyMembership(clientId);
  if (!auth.ok) {
    return {
      intelligence: hydrateCustomerIntelligenceFromWhatsApp({
        clientId,
        messages: [],
        memoryRecords: [],
      }),
      isTruncated: false,
      totalMessageCount: null,
      error: auth.error,
    };
  }

  const verifiedId = auth.membership.clientId;
  const loaded = await fetchWorkspaceMessagesAndMemory(verifiedId);
  if (loaded.error) {
    return {
      intelligence: hydrateCustomerIntelligenceFromWhatsApp({
        clientId: verifiedId,
        messages: [],
        memoryRecords: [],
      }),
      isTruncated: false,
      totalMessageCount: null,
      error: loaded.error,
    };
  }

  const intelligence = hydrateCustomerIntelligenceFromWhatsApp({
    clientId: verifiedId,
    messages: loaded.messages,
    memoryRecords: loaded.memoryRecords,
  });

  return {
    intelligence,
    isTruncated: loaded.isTruncated,
    totalMessageCount: loaded.totalMessageCount,
    error: null,
  };
}

/**
 * Loads Engagement hub data (WhatsApp communication history & channel state).
 */
export async function getEngagementHubData(
  clientId: string,
): Promise<EngagementHubData> {
  await connection();
  const auth = await verifyMembership(clientId);
  if (!auth.ok) {
    return {
      recentEvents: [],
      totalThreads: 0,
      totalMessages: 0,
      inboundMessages: 0,
      outboundMessages: 0,
      whatsappConnected: false,
      whatsappPhoneNumberId: null,
      isTruncated: false,
      totalMessageCount: null,
      error: auth.error,
    };
  }

  const verifiedId = auth.membership.clientId;
  const loaded = await fetchWorkspaceMessagesAndMemory(verifiedId);
  const waPhoneId =
    auth.membership.client?.whatsapp_phone_number_id?.trim() || null;

  if (loaded.error) {
    return {
      recentEvents: [],
      totalThreads: 0,
      totalMessages: 0,
      inboundMessages: 0,
      outboundMessages: 0,
      whatsappConnected: Boolean(waPhoneId),
      whatsappPhoneNumberId: waPhoneId,
      isTruncated: false,
      totalMessageCount: null,
      error: loaded.error,
    };
  }

  const intelligence = hydrateCustomerIntelligenceFromWhatsApp({
    clientId: verifiedId,
    messages: loaded.messages,
    memoryRecords: loaded.memoryRecords,
  });

  let inboundMessages = 0;
  let outboundMessages = 0;
  for (const msg of loaded.messages) {
    const role = normalizeMessageRole(msg.role);
    if (role === "user") inboundMessages += 1;
    else if (role === "assistant") outboundMessages += 1;
  }

  const threadsCount = intelligence.profiles.filter(
    (p: UnifiedCustomerProfile) => p.conversations.length > 0,
  ).length;

  return {
    recentEvents: intelligence.recentEvents,
    totalThreads: threadsCount,
    totalMessages: loaded.messages.length,
    inboundMessages,
    outboundMessages,
    whatsappConnected: Boolean(waPhoneId),
    whatsappPhoneNumberId: waPhoneId,
    isTruncated: loaded.isTruncated,
    totalMessageCount: loaded.totalMessageCount,
    error: null,
  };
}

/**
 * Loads truthful integration connection states for the active workspace.
 */
export async function getIntegrationsPageData(
  clientId: string,
  canManage: boolean,
): Promise<IntegrationsPageData> {
  await connection();
  const auth = await verifyMembership(clientId);
  if (!auth.ok) {
    return {
      integrations: [],
      connectedCount: 0,
      plannedCount: 0,
      canManage: false,
    };
  }

  const integrations = getWorkspaceIntegrationStates(
    auth.membership.clientId,
    auth.membership.client,
  );

  const connectedCount = integrations.filter(
    (item) => item.status === "connected",
  ).length;
  const plannedCount = integrations.filter(
    (item) => item.implementationStage === "planned_adapter",
  ).length;

  return {
    integrations,
    connectedCount,
    plannedCount,
    canManage,
  };
}

/**
 * Loads Retention Automation Centre foundation state and real audience readiness counts.
 */
export async function getRetentionCentreData(
  clientId: string,
): Promise<RetentionCentreData> {
  await connection();
  const auth = await verifyMembership(clientId);
  if (!auth.ok) {
    return {
      workflows: [],
      runs: [],
      triggers: AUTOMATION_TRIGGER_CATALOG,
      templates: RETENTION_WORKFLOW_TEMPLATES,
      eligibleInactiveCount: 0,
      repeatEngagedCount: 0,
      whatsappConnected: false,
      engineSchemaReady: false,
      error: auth.error,
    };
  }

  const verifiedId = auth.membership.clientId;
  const loaded = await fetchWorkspaceMessagesAndMemory(verifiedId);
  const waPhoneId =
    auth.membership.client?.whatsapp_phone_number_id?.trim() || null;

  if (loaded.error) {
    return {
      workflows: [],
      runs: [],
      triggers: AUTOMATION_TRIGGER_CATALOG,
      templates: RETENTION_WORKFLOW_TEMPLATES,
      eligibleInactiveCount: 0,
      repeatEngagedCount: 0,
      whatsappConnected: Boolean(waPhoneId),
      engineSchemaReady: false,
      error: loaded.error,
    };
  }

  const intelligence = hydrateCustomerIntelligenceFromWhatsApp({
    clientId: verifiedId,
    messages: loaded.messages,
    memoryRecords: loaded.memoryRecords,
  });

  return {
    workflows: [],
    runs: [],
    triggers: AUTOMATION_TRIGGER_CATALOG,
    templates: RETENTION_WORKFLOW_TEMPLATES,
    eligibleInactiveCount: intelligence.inactive30dCount,
    repeatEngagedCount: intelligence.repeatEngagedCount,
    whatsappConnected: Boolean(waPhoneId),
    engineSchemaReady: false,
    error: null,
  };
}

function formatUtcDayLabel(dateKey: string): string {
  const [y, m, d] = dateKey.split("-").map((v) => Number.parseInt(v, 10));
  if (!y || !m || !d) return dateKey;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(dt);
}

/**
 * Loads real customer, engagement, and retention analytics derived strictly
 * from verified workspace records. Revenue metrics stay explicitly gated.
 */
export async function getAnalyticsOverviewData(
  clientId: string,
): Promise<AnalyticsOverviewData> {
  await connection();
  const auth = await verifyMembership(clientId);
  if (!auth.ok) {
    return {
      totalCustomers: 0,
      totalMessages: 0,
      inboundMessages: 0,
      outboundMessages: 0,
      responseRatePercent: null,
      memoryCoveragePercent: 0,
      active7dCustomers: 0,
      inactive30dCustomers: 0,
      repeatEngagedCustomers: 0,
      hasCommerceSource: false,
      dailySeries: [],
      segments: [],
      isTruncated: false,
      totalMessageCount: null,
      error: auth.error,
    };
  }

  const verifiedId = auth.membership.clientId;
  const loaded = await fetchWorkspaceMessagesAndMemory(verifiedId);
  if (loaded.error) {
    return {
      totalCustomers: 0,
      totalMessages: 0,
      inboundMessages: 0,
      outboundMessages: 0,
      responseRatePercent: null,
      memoryCoveragePercent: 0,
      active7dCustomers: 0,
      inactive30dCustomers: 0,
      repeatEngagedCustomers: 0,
      hasCommerceSource: false,
      dailySeries: [],
      segments: [],
      isTruncated: false,
      totalMessageCount: null,
      error: loaded.error,
    };
  }

  const nowMs = Date.now();
  const intelligence = hydrateCustomerIntelligenceFromWhatsApp({
    clientId: verifiedId,
    messages: loaded.messages,
    memoryRecords: loaded.memoryRecords,
    referenceTimeMs: nowMs,
  });

  let inboundMessages = 0;
  let outboundMessages = 0;

  // Build 14-day trailing UTC bucket map so charts are deterministic.
  const dayBuckets = new Map<
    string,
    { inbound: number; outbound: number; waIds: Set<string> }
  >();
  for (let offset = 13; offset >= 0; offset -= 1) {
    const dt = new Date(nowMs - offset * 86_400_000);
    const key = dt.toISOString().slice(0, 10);
    dayBuckets.set(key, { inbound: 0, outbound: 0, waIds: new Set() });
  }

  for (const msg of loaded.messages) {
    const role = normalizeMessageRole(msg.role);
    if (role === "user") inboundMessages += 1;
    else if (role === "assistant") outboundMessages += 1;

    const dateKey = msg.created_at?.slice(0, 10);
    const bucket = dateKey ? dayBuckets.get(dateKey) : undefined;
    if (bucket) {
      if (role === "user") bucket.inbound += 1;
      else if (role === "assistant") bucket.outbound += 1;
      bucket.waIds.add(msg.wa_id);
    }
  }

  const dailySeries: DailyActivityPoint[] = Array.from(
    dayBuckets.entries(),
  ).map(([dateKey, bucket]) => ({
    dateKey,
    label: formatUtcDayLabel(dateKey),
    inbound: bucket.inbound,
    outbound: bucket.outbound,
    activeCustomers: bucket.waIds.size,
  }));

  const totalCustomers = intelligence.profiles.length;
  const memoryEnrichedCount =
    intelligence.segments.find((s) => s.slug === "memory_enriched")
      ?.memberCount ?? 0;

  const memoryCoveragePercent =
    totalCustomers > 0
      ? Math.round((memoryEnrichedCount / totalCustomers) * 100)
      : 0;

  const responseRatePercent =
    inboundMessages > 0
      ? Math.min(100, Math.round((outboundMessages / inboundMessages) * 100))
      : null;

  return {
    totalCustomers,
    totalMessages: loaded.messages.length,
    inboundMessages,
    outboundMessages,
    responseRatePercent,
    memoryCoveragePercent,
    active7dCustomers: intelligence.active7dCount,
    inactive30dCustomers: intelligence.inactive30dCount,
    repeatEngagedCustomers: intelligence.repeatEngagedCount,
    hasCommerceSource: false,
    dailySeries,
    segments: intelligence.segments,
    isTruncated: loaded.isTruncated,
    totalMessageCount: loaded.totalMessageCount,
    error: null,
  };
}
