import type { WorkspaceClientSummary } from "@/lib/auth/workspace";
import type {
  IntegrationConnectionSummary,
  IntegrationProviderAdapter,
  IntegrationProviderDescriptor,
  IntegrationProviderId,
} from "./types";

export const INTEGRATION_PROVIDER_CATALOG: readonly IntegrationProviderDescriptor[] =
  [
    {
      provider: "whatsapp_cloud_api",
      displayName: "WhatsApp Cloud API",
      shortDescription:
        "Meta WhatsApp Business messaging via ClientWeb's durable Cloudflare Worker and AI assistant.",
      category: "messaging",
      authMode: "managed_cloud_worker",
      implementationStage: "live_worker_channel",
      capabilities: {
        webhooks: "verified",
        historicalSync: "unverified",
        outboundMessaging: "verified",
        customerProfiles: "conditional",
        revenueData: "unverified",
      },
      requiredWebhookTopics: ["messages"],
      requiredScopes: ["whatsapp_business_messaging"],
      capabilityNotes: ["Existing WhatsApp Worker remains operational; this registry adapter is still a non-operational stub."],
      docsHref: "/whatsapp",
    },
    {
      provider: "shopify",
      displayName: "Shopify",
      shortDescription:
        "Planned commerce sync for customers, catalogue, orders, checkouts and refunds; no live adapter is enabled.",
      category: "commerce",
      authMode: "oauth2",
      implementationStage: "planned_adapter",
      capabilities: {
        webhooks: "verified",
        historicalSync: "verified",
        outboundMessaging: "unverified",
        customerProfiles: "verified",
        revenueData: "verified",
      },
      requiredWebhookTopics: [
        "CUSTOMERS_CREATE",
        "CUSTOMERS_UPDATE",
        "PRODUCTS_CREATE",
        "PRODUCTS_UPDATE",
        "PRODUCTS_DELETE",
        "ORDERS_CREATE",
        "ORDERS_UPDATED",
        "ORDERS_PAID",
        "ORDERS_CANCELLED",
        "ORDERS_FULFILLED",
        "REFUNDS_CREATE",
        "CHECKOUTS_CREATE",
        "CHECKOUTS_UPDATE",
      ],
      requiredScopes: ["read_customers", "read_orders", "read_products"],
      capabilityNotes: ["Checkout access additionally requires read_orders and the shop's abandoned-checkout permission (manage_abandoned_checkouts); customer data access may require protected customer data approval."],
    },
    {
      provider: "klaviyo",
      displayName: "Klaviyo",
      shortDescription:
        "Profiles, events and reporting data; webhook and action support depends on account eligibility and granted scopes.",
      category: "marketing_automation",
      authMode: "oauth2",
      implementationStage: "planned_adapter",
      capabilities: {
        webhooks: "conditional",
        historicalSync: "verified",
        outboundMessaging: "conditional",
        customerProfiles: "verified",
        revenueData: "verified",
      },
      requiredWebhookTopics: [],
      requiredScopes: ["profiles:read", "events:read", "lists:read", "segments:read", "metrics:read", "campaigns:read", "flows:read", "forms:read", "subscriptions:read"],
      capabilityNotes: ["OAuth is recommended for third-party integrations. System Webhooks API availability is limited to eligible Advanced KDP customers/app partners; flow webhooks are a separate capability."],
    },
    {
      provider: "bitespeed",
      displayName: "BiteSpeed",
      shortDescription:
        "Provider API, authentication, webhook and synchronization capabilities are not yet verified.",
      category: "retention_crm",
      authMode: "vendor_defined",
      implementationStage: "planned_adapter",
      capabilities: {
        webhooks: "unverified",
        historicalSync: "unverified",
        outboundMessaging: "unverified",
        customerProfiles: "unverified",
        revenueData: "unverified",
      },
      requiredWebhookTopics: [],
      requiredScopes: [],
      capabilityNotes: ["No public API contract for authentication, scopes, sync, or webhooks was verified. Obtain vendor documentation and account-specific confirmation before implementation."],
    },
  ];

function createPlannedAdapterStub(
  descriptor: IntegrationProviderDescriptor,
): IntegrationProviderAdapter {
  const notImplementedMsg = `${descriptor.displayName} connector is planned and not yet enabled for live connections.`;

  return {
    descriptor,
    lifecycle: {
      async initiateConnection() {
        return {
          status: "not_implemented",
          message: notImplementedMsg,
        };
      },
      async completeAuthorization() {
        throw new Error(notImplementedMsg);
      },
      async pauseConnection() {
        throw new Error(notImplementedMsg);
      },
      async resumeConnection() {
        throw new Error(notImplementedMsg);
      },
      async disconnect() {
        throw new Error(notImplementedMsg);
      },
      async refreshToken() {
        return { refreshed: false, expiresAt: null };
      },
      async getConnectionStatus({ clientId }) {
        return buildDefaultIntegrationSummary(descriptor, clientId, null);
      },
    },
    webhooks: {
      async registerWebhooks() {
        throw new Error(notImplementedMsg);
      },
      async verifyIncomingSignature() {
        return { valid: false, reason: notImplementedMsg };
      },
      async listRegistrations() {
        return [];
      },
      async deregisterWebhooks() {
        return;
      },
    },
    normalizer: {
      supportsTopic(topic: string) {
        return descriptor.requiredWebhookTopics.includes(topic);
      },
      normalizeWebhookPayload() {
        return [];
      },
      normalizeSyncRecord() {
        return null;
      },
    },
    syncRunner: {
      async enqueueSync() {
        throw new Error(notImplementedMsg);
      },
      async claimNextSync() {
        throw new Error(notImplementedMsg);
      },
      async heartbeatSync() {
        throw new Error(notImplementedMsg);
      },
      async executeSyncBatch() {
        throw new Error(notImplementedMsg);
      },
      async getSyncCursor() {
        return null;
      },
      async checkpointCursor() {
        throw new Error(notImplementedMsg);
      },
      async completeSync() {
        throw new Error(notImplementedMsg);
      },
      async failSync() {
        throw new Error(notImplementedMsg);
      },
    },
    async probeHealth({ clientId }) {
      return {
        clientId,
        provider: descriptor.provider,
        healthState: "not_configured",
        webhookVerified: false,
        lastSuccessAt: null,
        lastErrorAt: null,
        lastErrorCode: null,
        consecutiveFailures: 0,
        safeMessage: notImplementedMsg,
      };
    },
  };
}

export const INTEGRATION_PROVIDER_REGISTRY: Record<
  IntegrationProviderId,
  IntegrationProviderAdapter
> = {
  whatsapp_cloud_api: createPlannedAdapterStub(INTEGRATION_PROVIDER_CATALOG[0]),
  shopify: createPlannedAdapterStub(INTEGRATION_PROVIDER_CATALOG[1]),
  klaviyo: createPlannedAdapterStub(INTEGRATION_PROVIDER_CATALOG[2]),
  bitespeed: createPlannedAdapterStub(INTEGRATION_PROVIDER_CATALOG[3]),
};

export function getProviderDescriptor(
  provider: IntegrationProviderId,
): IntegrationProviderDescriptor {
  return INTEGRATION_PROVIDER_REGISTRY[provider].descriptor;
}

export function buildDefaultIntegrationSummary(
  descriptor: IntegrationProviderDescriptor,
  clientId: string,
  whatsappPhoneNumberId: string | null,
): IntegrationConnectionSummary {
  if (descriptor.provider === "whatsapp_cloud_api") {
    const phoneId = whatsappPhoneNumberId?.trim() || null;
    const isConnected = Boolean(phoneId);
    return {
      connectionId: null,
      clientId,
      provider: descriptor.provider,
      displayName: descriptor.displayName,
      category: descriptor.category,
      implementationStage: descriptor.implementationStage,
      status: isConnected ? "connected" : "not_connected",
      healthState: isConnected ? "healthy" : "not_configured",
      externalAccountId: phoneId,
      scopes: isConnected ? [...descriptor.requiredScopes] : [],
      lastSyncAt: null,
      lastWebhookAt: null,
      lastErrorCode: null,
      lastErrorSummary: null,
      consecutiveFailures: 0,
      capabilities: { ...descriptor.capabilities },
    };
  }

  // Planned providers never report a fake connected state.
  return {
    connectionId: null,
    clientId,
    provider: descriptor.provider,
    displayName: descriptor.displayName,
    category: descriptor.category,
    implementationStage: descriptor.implementationStage,
    status: "not_connected",
    healthState: "not_configured",
    externalAccountId: null,
    scopes: [],
    lastSyncAt: null,
    lastWebhookAt: null,
    lastErrorCode: null,
    lastErrorSummary: null,
    consecutiveFailures: 0,
    capabilities: { ...descriptor.capabilities },
  };
}

/**
 * Resolves truthful integration connection statuses for the active workspace.
 * Currently reflects the live WhatsApp channel from `clients.whatsapp_phone_number_id`
 * and lists planned integrations honestly as Not Connected.
 */
export function getWorkspaceIntegrationStates(
  clientId: string,
  clientSummary: WorkspaceClientSummary | null,
): IntegrationConnectionSummary[] {
  const waPhoneId = clientSummary?.whatsapp_phone_number_id ?? null;
  return INTEGRATION_PROVIDER_CATALOG.map((descriptor) =>
    buildDefaultIntegrationSummary(descriptor, clientId, waPhoneId),
  );
}
