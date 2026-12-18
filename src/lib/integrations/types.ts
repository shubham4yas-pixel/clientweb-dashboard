/**
 * Provider-independent Integration Centre contracts.
 *
 * Security invariant:
 * - Browser-facing DTOs (`IntegrationConnectionSummary`, `IntegrationProviderDescriptor`)
 *   must NEVER contain raw tokens, API keys, webhook secrets, or encrypted payloads.
 * - All credential material stays inside server/worker boundaries using
 *   `CredentialVaultStore` and `integration_credentials` (service_role only).
 */

import type { CanonicalCustomerEventType } from "@/lib/customer-intelligence/canonical";

export type IntegrationProviderId =
  | "whatsapp_cloud_api"
  | "shopify"
  | "klaviyo"
  | "bitespeed";

export type IntegrationCategory =
  | "messaging"
  | "commerce"
  | "marketing_automation"
  | "retention_crm";

export type IntegrationAuthMode =
  | "managed_cloud_worker"
  | "oauth2"
  | "api_key"
  | "system_token_webhook"
  | "vendor_defined";

export type IntegrationImplementationStage =
  | "live_worker_channel"
  | "planned_adapter";

export type ConnectionStatus =
  | "not_connected"
  | "pending_auth"
  | "connected"
  | "syncing"
  | "degraded"
  | "error"
  | "disconnected"
  | "revoked";

export type IntegrationHealthState =
  | "healthy"
  | "degraded"
  | "failing"
  | "not_configured";

export type IntegrationErrorCategory =
  | "auth_expired"
  | "rate_limited"
  | "network_timeout"
  | "invalid_payload"
  | "webhook_signature_invalid"
  | "provider_outage"
  | "configuration_missing";

export type CredentialKind =
  | "oauth_token"
  | "api_key"
  | "webhook_secret"
  | "system_token";

export type CapabilityEvidence = "verified" | "conditional" | "unverified";

export interface IntegrationCapabilities {
  webhooks: CapabilityEvidence;
  historicalSync: CapabilityEvidence;
  outboundMessaging: CapabilityEvidence;
  customerProfiles: CapabilityEvidence;
  revenueData: CapabilityEvidence;
}

export interface IntegrationProviderDescriptor {
  provider: IntegrationProviderId;
  displayName: string;
  shortDescription: string;
  category: IntegrationCategory;
  authMode: IntegrationAuthMode;
  implementationStage: IntegrationImplementationStage;
  capabilities: IntegrationCapabilities;
  requiredWebhookTopics: string[];
  requiredScopes: string[];
  capabilityNotes: string[];
  docsHref?: string;
}

/**
 * Browser-safe representation of a workspace integration connection.
 * Deliberately excludes all secrets, tokens, and credential ciphertext.
 */
export interface IntegrationConnectionSummary {
  connectionId: string | null;
  clientId: string;
  provider: IntegrationProviderId;
  displayName: string;
  category: IntegrationCategory;
  implementationStage: IntegrationImplementationStage;
  status: ConnectionStatus;
  healthState: IntegrationHealthState;
  externalAccountId: string | null;
  scopes: string[];
  lastSyncAt: string | null;
  lastWebhookAt: string | null;
  lastErrorCode: IntegrationErrorCategory | null;
  lastErrorSummary: string | null;
  consecutiveFailures: number;
  capabilities: IntegrationCapabilities;
}

// ---------------------------------------------------------------------------
// Encrypted Credential Storage (Server-Only)
// ---------------------------------------------------------------------------

export interface EncryptedCredentialPayload {
  algorithm: "aes-256-gcm";
  keyVersion: number;
  iv: string;
  authTag: string;
  ciphertext: string;
  fingerprintLast4?: string;
}

export interface StoredCredentialRecord {
  id: string;
  connectionId: string;
  clientId: string;
  credentialType: CredentialKind;
  encrypted: EncryptedCredentialPayload;
  tokenExpiresAt: string | null;
  rotatedAt: string | null;
  revokedAt: string | null;
}

export interface PlaintextCredentialBundle {
  accessToken?: string;
  refreshToken?: string;
  apiKey?: string;
  webhookSecret?: string;
  metadata?: Record<string, string>;
}

export interface CredentialVaultStore {
  storeCredentials(params: {
    connectionId: string;
    clientId: string;
    credentialType: CredentialKind;
    bundle: PlaintextCredentialBundle;
    tokenExpiresAt?: string | null;
  }): Promise<{ id: string; keyVersion: number }>;

  loadDecryptedCredentials(params: {
    connectionId: string;
    clientId: string;
    credentialType: CredentialKind;
  }): Promise<PlaintextCredentialBundle | null>;

  rotateCredentials(params: {
    connectionId: string;
    clientId: string;
    credentialType: CredentialKind;
    nextBundle: PlaintextCredentialBundle;
  }): Promise<{ keyVersion: number; rotatedAt: string }>;

  revokeCredentials(params: {
    connectionId: string;
    clientId: string;
  }): Promise<void>;
}

// ---------------------------------------------------------------------------
// Connection Lifecycle
// ---------------------------------------------------------------------------

export interface InitiateConnectionInput {
  clientId: string;
  actorUserId: string;
  redirectUri?: string;
  externalAccountHint?: string;
}

export interface InitiateConnectionResult {
  status: "redirect_required" | "credentials_required" | "not_implemented";
  authorizationUrl?: string;
  stateToken?: string;
  message: string;
}

export interface IntegrationConnectionLifecycle {
  initiateConnection(
    input: InitiateConnectionInput,
  ): Promise<InitiateConnectionResult>;

  completeAuthorization(input: {
    clientId: string;
    actorUserId: string;
    code?: string;
    state?: string;
    credentials?: PlaintextCredentialBundle;
    externalAccountId?: string;
  }): Promise<IntegrationConnectionSummary>;

  pauseConnection(params: {
    clientId: string;
    connectionId: string;
  }): Promise<IntegrationConnectionSummary>;

  resumeConnection(params: {
    clientId: string;
    connectionId: string;
  }): Promise<IntegrationConnectionSummary>;

  disconnect(params: {
    clientId: string;
    connectionId: string;
  }): Promise<void>;

  refreshToken(params: {
    clientId: string;
    connectionId: string;
  }): Promise<{ refreshed: boolean; expiresAt: string | null }>;

  getConnectionStatus(params: {
    clientId: string;
  }): Promise<IntegrationConnectionSummary>;
}

// ---------------------------------------------------------------------------
// Webhook Registration & Verification
// ---------------------------------------------------------------------------

export interface WebhookRegistrationRecord {
  id: string;
  connectionId: string;
  clientId: string;
  provider: IntegrationProviderId;
  topic: string;
  externalWebhookId: string | null;
  callbackUrl: string;
  status: "pending" | "active" | "failed" | "disabled";
  lastDeliveryAt: string | null;
  lastError: string | null;
}

export interface WebhookVerificationResult {
  valid: boolean;
  reason?: string;
  externalEventId?: string;
}

export interface WebhookRegistrationManager {
  registerWebhooks(params: {
    clientId: string;
    connectionId: string;
    callbackBaseUrl: string;
    topics: string[];
  }): Promise<WebhookRegistrationRecord[]>;

  verifyIncomingSignature(params: {
    rawBody: string;
    headers: Record<string, string | undefined>;
    webhookSecret: string;
  }): Promise<WebhookVerificationResult>;

  listRegistrations(params: {
    clientId: string;
    connectionId: string;
  }): Promise<WebhookRegistrationRecord[]>;

  deregisterWebhooks(params: {
    clientId: string;
    connectionId: string;
  }): Promise<void>;
}

// ---------------------------------------------------------------------------
// Event Normalisation
// ---------------------------------------------------------------------------

export type { CanonicalCustomerEventType } from "@/lib/customer-intelligence/canonical";

export interface NormalizedCustomerHints {
  whatsappWaId?: string;
  phoneE164?: string;
  email?: string;
  externalCustomerId?: string;
  displayName?: string;
}

export interface NormalizedIntegrationEvent {
  idempotencyKey: string;
  clientId: string;
  provider: IntegrationProviderId;
  externalEventId: string | null;
  eventType: CanonicalCustomerEventType;
  occurredAt: string;
  channel: "whatsapp" | "shopify" | "klaviyo" | "bitespeed" | "email" | "web";
  customerHints: NormalizedCustomerHints;
  payload: Record<string, unknown>;
  schemaVersion: 1;
}

export interface EventNormalizer {
  supportsTopic(topic: string): boolean;

  normalizeWebhookPayload(params: {
    clientId: string;
    topic: string;
    payload: unknown;
    receivedAtIso: string;
  }): NormalizedIntegrationEvent[];

  normalizeSyncRecord(params: {
    clientId: string;
    entityKind: "customer" | "order" | "message" | "event";
    record: unknown;
  }): NormalizedIntegrationEvent | null;
}

// ---------------------------------------------------------------------------
// Synchronisation Jobs & Health Reporting
// ---------------------------------------------------------------------------

export type SyncJobKind =
  | "initial_backfill"
  | "incremental_delta"
  | "webhook_replay"
  | "health_probe";

export type SyncJobStatus =
  | "queued"
  | "running"
  | "succeeded"
  | "partial"
  | "failed"
  | "dead_letter"
  | "cancelled";

export interface SyncCursorState {
  cursorToken?: string;
  sinceIso?: string;
  page?: number;
  entityKind?: string;
}

export interface SyncJobDescriptor {
  id: string;
  connectionId: string;
  clientId: string;
  provider: IntegrationProviderId;
  jobKind: SyncJobKind;
  status: SyncJobStatus;
  idempotencyKey: string;
  cursorState: SyncCursorState;
  recordsProcessed: number;
  recordsFailed: number;
  attemptCount: number;
  maxAttempts: number;
  nextRetryAt: string | null;
  leaseOwner: string | null;
  leaseToken: string | null;
  leaseExpiresAt: string | null;
  heartbeatAt: string | null;
  startedAt: string | null;
  completedAt: string | null;
  errorCode: IntegrationErrorCategory | null;
  errorSummary: string | null;
}

export interface SyncBatchExecutionResult {
  status: SyncJobStatus;
  recordsProcessed: number;
  recordsFailed: number;
  nextCursor: SyncCursorState | null;
  events: NormalizedIntegrationEvent[];
  errorCode?: IntegrationErrorCategory;
  errorSummary?: string;
}

export interface IntegrationSyncRunner {
  enqueueSync(params: {
    clientId: string;
    connectionId: string;
    jobKind: SyncJobKind;
    idempotencyKey: string;
  }): Promise<SyncJobDescriptor>;

  /** Atomically claims a due/expired job with a fresh lease token; not implemented by current stubs. */
  claimNextSync(params: {
    workerId: string;
    leaseDurationSeconds: number;
  }): Promise<SyncJobDescriptor | null>;

  /** Extends only the current unexpired lease, fenced by `leaseToken`. */
  heartbeatSync(params: {
    jobId: string;
    clientId: string;
    leaseToken: string;
    leaseDurationSeconds: number;
  }): Promise<SyncJobDescriptor>;

  executeSyncBatch(params: {
    job: SyncJobDescriptor;
    credentials: PlaintextCredentialBundle;
  }): Promise<SyncBatchExecutionResult>;

  getSyncCursor(params: {
    clientId: string;
    connectionId: string;
  }): Promise<SyncCursorState | null>;

  checkpointCursor(params: {
    jobId: string;
    clientId: string;
    leaseToken: string;
    cursor: SyncCursorState;
  }): Promise<void>;

  completeSync(params: {
    jobId: string;
    clientId: string;
    leaseToken: string;
    status: "succeeded" | "partial";
  }): Promise<void>;

  failSync(params: {
    jobId: string;
    clientId: string;
    leaseToken: string;
    errorCode: IntegrationErrorCategory;
    safeErrorSummary: string;
    nextRetryAt: string | null;
    deadLetter: boolean;
  }): Promise<void>;
}

export interface IntegrationHealthReport {
  clientId: string;
  provider: IntegrationProviderId;
  healthState: IntegrationHealthState;
  webhookVerified: boolean;
  lastSuccessAt: string | null;
  lastErrorAt: string | null;
  lastErrorCode: IntegrationErrorCategory | null;
  consecutiveFailures: number;
  safeMessage: string;
}

export interface IntegrationProviderAdapter {
  descriptor: IntegrationProviderDescriptor;
  lifecycle: IntegrationConnectionLifecycle;
  webhooks: WebhookRegistrationManager;
  normalizer: EventNormalizer;
  syncRunner: IntegrationSyncRunner;
  probeHealth(params: {
    clientId: string;
    connectionId: string | null;
  }): Promise<IntegrationHealthReport>;
}

