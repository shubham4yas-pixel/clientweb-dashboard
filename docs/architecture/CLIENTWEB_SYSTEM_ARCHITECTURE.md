# ClientWeb Retention Platform — System Architecture (Phase 1)

**Status:** Phase 1 Foundation & Architecture Specification  
**Repository:** `clientweb-dashboard`  
**Production URL:** `https://clientweb.inertiva.shop`  
**Last Updated:** December 2026  

---

## 1. Executive Summary & Evolution Strategy

ClientWeb currently operates as a multi-tenant WhatsApp AI customer support SaaS built on:
- **Next.js 16 (App Router) + React 19 + Tailwind CSS v4** on Vercel (`clientweb-dashboard`)
- **Supabase Auth & PostgreSQL** with strict Row-Level Security (RLS) scoped by `business_users`
- **Cloudflare Worker (`fancy-scene-bd4d`)** backed by Cloudflare Queues (`clientweb-message-queue`, `clientweb-message-dlq`), Meta WhatsApp Cloud API (`v27.0`), and Groq (`openai/gpt-oss-120b`)

This document defines the target architecture to evolve ClientWeb into a **modular, multi-tenant customer retention platform** supporting future integrations (**Shopify**, **Klaviyo**, **WhatsApp Cloud API managed connectors**, **BiteSpeed**, and commerce/messaging webhooks) while enforcing **zero disruption** to existing production infrastructure.

### Production Safety Boundary (Phase 1)
During Phase 1, the following existing subsystems remain **untouched and protected**:
- Existing PostgreSQL tables (`clients`, `client_settings`, `whatsapp_messages`, `customer_memory`, `business_users`, `whatsapp_message_jobs`, `demo_leads`, `platform_admins`, and isolated `sales_*` tables)
- Existing Cloudflare Worker code, queue bindings, secrets, and Meta webhook pipeline
- Existing authentication (`src/proxy.ts`, `/login`, `/auth/callback`, `clientweb_active_business` cookie)
- Existing dashboard routes (`/overview`, `/conversations`, `/customers`, `/knowledge-base`, `/ai-assistant`, `/whatsapp`, `/business-settings`, `/account-settings`, `/leads`) and public/legal routes

---

## 2. System Architecture & Component Boundaries

### 2.1 High-Level Component Architecture

```mermaid
flowchart TB
    subgraph External["External Channels & Third-Party Platforms"]
        WA["Meta WhatsApp Cloud API (Live)"]
        SH["Shopify (Planned)"]
        KL["Klaviyo (Planned)"]
        BS["BiteSpeed (Planned)"]
    end

    subgraph EdgeLive["Protected Live Messaging Plane (Cloudflare)"]
        CFW["Cloudflare Worker: fancy-scene-bd4d\nHMAC Verify · Enqueue · Queue Consumer · Groq AI"]
        CFQ["Cloudflare Queue & DLQ\nclientweb-message-queue / dlq"]
        CFW <--> CFQ
    end

    subgraph ControlPlane["Dashboard & Application Plane (Next.js 16 App Router)"]
        AUTH["Auth & Workspace Proxy\nsrc/proxy.ts · getWorkspaceContext()"]
        UI["Modular Dashboard Modules\nOverview · Customers · Engagement · Retention\nIntegrations · Analytics · KB · AI Assistant"]
        INT["Integration Framework\nProvider Registry · Credential Crypto\nWebhook Verifier · Normalizer"]
        CI["Customer Intelligence Engine\nIdentity Resolution · Segments\nUnified Timeline Hydration"]
        RET["Retention Engine (Foundation)\nWorkflow Definitions · Trigger Specs · Run Ledger"]
        ADMIN["Isolated Platform Admin\n/leads · /admin/sales-agent"]
    end

    subgraph AsyncFuture["Planned Ingestion & Automation Plane (Phase 2+)"]
        ING["Provider Webhook Ingress & Sync Workers"]
        EVBUS["Canonical Event Processor"]
        AUTOW["Automation Evaluator & Dispatcher"]
    end

    subgraph DataPlane["Supabase PostgreSQL & Auth"]
        SBAUTH["Supabase Auth (auth.users)"]
        LIVE_DB[("Live Protected Tables\nclients · business_users · client_settings\nwhatsapp_messages · customer_memory\nwhatsapp_message_jobs · demo_leads")]
        NEW_DB[("Proposed Retention Tables (Migration 004)\nintegration_* · campaign snapshots\ncustomer profiles / identities / events / consent\nsegments · products / variants / orders / items\nrefunds · checkouts · attribution\nversioned automation · currency rollups")]
        CREDS[("integration_credentials\nservice_role ONLY · AES-256-GCM")]
    end

    WA <--> CFW
    CFW <--> LIVE_DB

    AUTH --> SBAUTH
    UI --> AUTH
    UI --> CI
    UI --> INT
    UI --> RET
    CI --> LIVE_DB
    CI -. "Phase 2+" .-> NEW_DB
    INT --> LIVE_DB
    INT -. "Phase 2+" .-> NEW_DB
    INT -. "Server-only secrets" .-> CREDS
    ADMIN --> LIVE_DB

    SH -. "Planned" .-> ING
    KL -. "Planned" .-> ING
    BS -. "Planned" .-> ING
    ING -.-> CREDS
    ING -.-> EVBUS
    EVBUS -.-> NEW_DB
    EVBUS -.-> AUTOW
    AUTOW -.-> NEW_DB
    AUTOW -.-> WA
```

### 2.2 Component Boundaries & Responsibilities

| Boundary | Owns | Must Never Do |
| --- | --- | --- |
| **Auth & Workspace Context (`src/lib/auth/workspace.ts`)** | Session validation, `business_users` lookup, active workspace cookie (`clientweb_active_business`) | Trust client-supplied `clientId` without `business_users` check |
| **Live Messaging Plane (Cloudflare Worker)** | Meta HMAC verification, durable `whatsapp_message_jobs` claiming, `customer_memory` updates, Groq reply generation, Meta Graph sends | Expose `SUPABASE_SECRET_KEY`, `GROQ_API_KEY`, or `WHATSAPP_ACCESS_TOKEN` to browser |
| **Integration Framework (`src/lib/integrations/`)** | Provider descriptors, lifecycle state contract, AES-256-GCM credential envelope, webhook signature verification interface, canonical event normalization, sync cursor/health contracts | Expose credentials to client components or fabricate connected states for unimplemented providers |
| **Customer Intelligence (`src/lib/customer-intelligence/`)** | Identity normalization, deterministic cross-channel deduplication, unified profile hydration, rule-based segmentation, timeline construction | Merge profiles across distinct `client_id` tenants or invent purchase/revenue history |
| **Retention Automation (`src/lib/retention/` + `/retention`)** | Workflow specs, trigger configuration contracts, execution run status model, channel compliance rules (24h window / templates) | Auto-send outbound messages in Phase 1 before provider adapters & compliance gates are active |
| **Platform Admin (`/leads`, `/admin/sales-agent`)** | Internal demo lead triage and internal sales pipeline restricted via `platform_admins` + `PLATFORM_LEAD_ADMIN_USER_IDS` | Mix internal sales records with tenant customer workspaces |

---

## 3. Multi-Tenant Data Model

Every workspace-scoped table uses `client_id text NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE` (matching the live `public.clients.id` `text` business slug convention). Child tables further enforce **composite foreign keys** referencing `(parent_id, client_id)` so cross-tenant foreign-key references are impossible at the database constraint level.

```mermaid
erDiagram
    clients ||--o{ business_users : "has members"
    clients ||--o| client_settings : "has settings"
    clients ||--o{ whatsapp_messages : "logs messages"
    clients ||--o{ customer_memory : "stores AI memory"

    clients ||--o{ integration_connections : "configures"
    integration_connections ||--o{ integration_credentials : "protects (service_role)"
    integration_connections ||--o{ integration_webhooks : "subscription registrations"
    integration_connections ||--o{ integration_webhook_deliveries : "receives individual deliveries"
    integration_connections ||--o{ integration_sync_jobs : "executes"

    clients ||--o{ customer_profiles : "owns"
    customer_profiles ||--o{ customer_identities : "resolves via"
    customer_profiles ||--o{ customer_events : "records"
    customer_profiles ||--o{ commerce_orders : "places"
    clients ||--o{ customer_segments : "defines"
    customer_segments ||--o{ customer_segment_memberships : "groups"
    customer_profiles ||--o{ customer_segment_memberships : "belongs to"

    clients ||--o{ automation_workflows : "defines"
    automation_workflows ||--o{ automation_runs : "triggers"
    customer_profiles ||--o{ automation_runs : "targets"
    automation_runs ||--o{ automation_step_logs : "audits"
    automation_runs ||--o{ automation_dispatch_ledger : "deduplicates outbound steps"
    automation_workflow_versions ||--o{ automation_dispatch_ledger : "pins approved version"
    customer_consent_records ||--o{ automation_dispatch_ledger : "records consent evidence"

    clients ||--o{ analytics_daily_rollups : "aggregates"

    clients {
        text id PK
        text business_name
        text whatsapp_phone_number_id
        text ai_instructions
        timestamptz created_at
    }
    integration_connections {
        uuid id PK
        text client_id FK
        text provider
        text external_account_id
        text status
        text health_status
        jsonb config
    }
    integration_credentials {
        uuid id PK
        uuid connection_id FK
        text client_id FK
        text credential_type
        text encryption_algorithm
        int key_version
        text iv
        text auth_tag
        text ciphertext
    }
    customer_profiles {
        uuid id PK
        text client_id FK
        text display_name
        text primary_phone_e164
        text whatsapp_wa_id
        text primary_email
        uuid merged_into_profile_id
        int total_interactions
        int total_orders
        bigint lifetime_value_cents
    }
    customer_identities {
        uuid id PK
        text client_id FK
        uuid customer_profile_id FK
        text identity_type
        text normalized_value
        text provider
        boolean verified
    }
    customer_events {
        uuid id PK
        text client_id FK
        uuid customer_profile_id FK
        text provider
        text channel
        text event_type
        text idempotency_key
        timestamptz occurred_at
    }
```

### Phase 1 Live vs. Proposed Boundary
- **Live today:** `clients`, `business_users`, `client_settings`, `whatsapp_messages`, `customer_memory`, `whatsapp_message_jobs`, `demo_leads`, `platform_admins`, and `sales_*` (after manual migration `003`).
- **Proposed in `docs/migrations/004_retention_platform_foundation.sql`:** All `integration_*`, `customer_*`, `commerce_orders`, `automation_*`, and `analytics_daily_rollups` tables. None are executed automatically in Phase 1.

---

## 4. Integration Architecture

### 4.1 Provider-Independent Adapter Contract
All integrations implement `IntegrationProviderAdapter` (`src/lib/integrations/types.ts`) and register in `INTEGRATION_PROVIDER_REGISTRY` (`src/lib/integrations/registry.ts`):
- **Metadata & Capabilities:** `provider`, `displayName`, `category`, `authMode` (`oauth2 | api_key | system_token_webhook | managed_cloud_worker`), `capabilities` (`supportsWebhooks`, `supportsHistoricalSync`, `supportsOutboundMessaging`, `providesRevenueData`, `providesCustomerProfiles`).
- **Connection Lifecycle:** `initiateConnection()`, `completeAuthorization()`, `pauseConnection()`, `resumeConnection()`, `disconnect()`, `refreshToken()`, `getConnectionStatus()`.
- **Webhook Registration & Verification:** `registerWebhooks()`, `verifyIncomingSignature()`, `listRegistrations()`, `deregisterWebhooks()`.
- **Event Normalization:** `normalizeWebhookPayload()` and `normalizeSyncRecord()` producing canonical `NormalizedIntegrationEvent`.
- **Synchronisation Jobs:** `enqueueSync()`, `executeSyncBatch()`, `getSyncCursor()`, `checkpointCursor()`.
- **Health & Error Reporting:** `IntegrationHealthReport` tracking `healthy | degraded | failing | not_configured`, consecutive failures, last webhook/sync timestamps, and secret-free error codes.

### 4.2 Connection Lifecycle State Machine

```mermaid
stateDiagram-v2
    [*] --> not_connected
    not_connected --> pending_auth : Start OAuth or Credential Setup
    pending_auth --> connected : Credentials Verified & Saved (Server-Only)
    pending_auth --> error : Verification Failed
    connected --> syncing : Initial Backfill or Delta Job
    syncing --> connected : Sync Succeeded
    syncing --> degraded : Partial Failures / Rate Limited
    connected --> degraded : Webhook Signature / Timeout Warning
    degraded --> connected : Health Probe Passed
    degraded --> error : Consecutive Failures >= Threshold
    error --> pending_auth : Re-authenticate / Rotate Credentials
    connected --> disconnected : Admin Disconnects
    connected --> revoked : Provider Revoked Token
    disconnected --> pending_auth : Reconnect
    revoked --> pending_auth : Re-authorize
```

### 4.3 Credential Security Rules
1. Browser-accessible tables (`clients`, `client_settings`, `integration_connections`) **never** contain tokens, API keys, app secrets, or ciphertext.
2. `public.integration_credentials` revokes all privileges from `PUBLIC`, `anon`, and `authenticated`, granting access strictly to `service_role`.
3. Server-side encryption uses **AES-256-GCM** (`src/lib/integrations/credentials.ts`) with a 256-bit key (`INTEGRATION_ENCRYPTION_KEY`) stored exclusively in server/worker runtime environment variables, supporting `key_version` rotation.
4. UI surfaces display only non-sensitive connection metadata (provider, status, external account identifier, last sync timestamp, and sanitized error codes).

### 4.4 Truthful Provider Status in Phase 1
- **WhatsApp Cloud API (Existing Live Worker Channel):** Active when `clients.whatsapp_phone_number_id` is configured; messages flow through Cloudflare Worker `fancy-scene-bd4d`.
- **Shopify, Klaviyo, BiteSpeed, and Managed WhatsApp OAuth Connector:** Registered in the Integration Directory as **Planned / Not Connected** until their external app credentials, OAuth flows, webhook endpoints, and `004` database tables are deployed and tested.

> Current registry capability evidence is intentionally more specific: Shopify capabilities are provider-documented but not connected; Klaviyo webhooks/actions are conditional on account and endpoint eligibility; BiteSpeed API capabilities remain unverified. See `PROVIDER_INTEGRATION_ARCHITECTURE.md`. Migration 004 remains unexecuted and now proposes 25 tables, including separate webhook-delivery and outbound-dispatch ledgers.

---

## 5. Customer Identity Resolution

To prevent duplicate customer records when the same person interacts across WhatsApp, Shopify, Klaviyo, or BiteSpeed, ClientWeb separates **canonical customer profiles** (`customer_profiles`) from **channel/provider identifiers** (`customer_identities`).

### 5.1 Deterministic Matching & Tenant Isolation

```mermaid
flowchart TD
    IN["Incoming Channel / Webhook Signal\n(clientId, provider, rawIdentifiers)"] --> SCOPE{"Verify clientId\nmatches authenticated\nworkspace / webhook owner"}
    SCOPE -- "Mismatch" --> REJ["Reject & Log Security Violation"]
    SCOPE -- "Valid" --> NORM["Normalize Identifiers\n- wa_id -> digits\n- phone -> E.164\n- email -> lowercase trim\n- provider ID -> trimmed string"]
    NORM --> LOOKUP["Lookup in customer_identities\nWHERE client_id = :clientId\nAND (identity_type, normalized_value) IN (...)"]
    LOOKUP --> FOUND{"Matched existing\nprofile(s)?"}
    FOUND -- "0 matches" --> CREATE["Create customer_profiles row\n+ Insert customer_identities\n(UNIQUE per client_id, type, value)"]
    FOUND -- "1 match" --> LINK["Reuse matched customer_profile_id\n+ Upsert any newly observed\nidentities onto same profile"]
    FOUND -- ">1 distinct profiles" --> MERGE["Select canonical primary profile\n(verified commerce/email > phone > wa_id)\nMark secondary merged_into_profile_id\nRe-parent identities & audit merge"]
    CREATE --> OUT["Unified Customer Profile Updated"]
    LINK --> OUT
    MERGE --> OUT
```

### 5.2 Phase 1 Continuity with `whatsapp_messages` and `customer_memory`
- Existing production tables key customers by `(client_id, wa_id)`.
- In Phase 1, `src/lib/customer-intelligence/hydrator.ts` builds unified customer profiles in memory from `whatsapp_messages` and `customer_memory` (including memory-only contacts), normalizing `wa_id` to deterministic `whatsapp_wa_id` and `phone_e164` identities.
- When Migration `004` is executed in Phase 2, an idempotent backfill script will populate `customer_profiles` and `customer_identities` from `(client_id, wa_id)` without altering `whatsapp_messages` or `customer_memory`.

---

## 6. Event Ingestion & Processing Pipeline

```mermaid
sequenceDiagram
    autonumber
    participant Provider as External Provider (Meta / Shopify / Klaviyo / BiteSpeed)
    participant Ingress as Webhook Ingress / Sync Worker
    participant Creds as integration_credentials (service_role)
    participant Bus as Event Normalizer & Identity Resolver
    participant DB as Supabase PostgreSQL (customer_events)
    participant Auto as Automation Engine

    Provider->>Ingress: POST webhook + HMAC Signature
    Ingress->>Creds: Load webhook secret (decrypt server-side)
    Ingress->>Ingress: Constant-time HMAC verification & payload size guard
    alt Invalid Signature
        Ingress-->>Provider: HTTP 401 Unauthorized (log non-PII security event)
    else Valid Signature
        Ingress->>Bus: Normalize provider payload -> NormalizedIntegrationEvent
        Bus->>DB: Idempotency check UNIQUE (client_id, provider, idempotency_key)
        alt Duplicate Event
            DB-->>Ingress: Existing event ID
            Ingress-->>Provider: HTTP 200 OK (idempotent skip)
        else New Event
            Bus->>DB: Resolve/create customer_profile + customer_identities
            Bus->>DB: Insert customer_events + update rollups
            Bus->>Auto: Enqueue automation trigger evaluation
            Ingress-->>Provider: HTTP 200 OK
        end
    end
```

---

## 7. Customer Intelligence Engine

The Customer Intelligence Engine (`src/lib/customer-intelligence/`) unifies fragmented signals into an actionable model:
1. **Unified Profile (`UnifiedCustomerProfile`):** Contact info, verified channel identifiers, AI memory summary, extracted preferences, metadata attributes, conversation threads, purchase history (only when verified `commerce_orders` exist), and segment memberships.
2. **Unified Activity Timeline:** Chronological event stream merging inbound/outbound WhatsApp messages, customer memory preference detections, and (when connected) commerce orders and automation deliveries.
3. **Deterministic Segmentation (`src/lib/customer-intelligence/segments.ts`):**
   - `all_engaged` — Contacts with recorded communication history
   - `memory_enriched` — Contacts with persisted `customer_memory` preferences or summary
   - `active_7d` — Customers active in the last 7 days
   - `needs_followup_30d` — Customers inactive for >30 days (re-engagement candidates)
   - `repeat_conversationalist` — Contacts with >=5 inbound messages
   - `preference_concise` / `preference_detailed` — Contacts with explicit `response_style` metadata
4. **Strict Anti-Fabrication Rule:** Revenue, average order value, and LTV remain `null` / unavailable until a verified commerce integration (e.g., Shopify) writes authenticated `commerce_orders`.

---

## 8. Retention Automation Engine

```mermaid
flowchart LR
    TRIG["Trigger Source\n(customer_events / segment_entered /\ninactivity schedule)"] --> MATCH["Match Active Workflows\nWHERE client_id = :clientId\nAND status = 'active'"]
    MATCH --> COND["Evaluate Condition Rules\n(channel, segment, order value, tags)"]
    COND --> CAP{"Cooldown / Frequency Cap\n& Idempotency Check"}
    CAP -- "Blocked" --> SKIP["Record automation_runs\nstatus = 'skipped' + skip_reason"]
    CAP -- "Eligible" --> POLICY{"Server-only gate\nlatest purpose/channel consent · suppression\nquiet hours · frequency · approval · capability"}
    POLICY -- "Non-compliant" --> SKIP
    POLICY -- "Compliant" --> RESERVE["Reserve automation_dispatch_ledger\nwith stable idempotency key"]
    RESERVE --> EXEC["Future provider action adapter\n(no dispatch is active)"]
    EXEC --> LOG["Persist automation_runs\nstep logs & dispatch outcome"]
```

### Guardrails
- Every `automation_runs` row enforces `UNIQUE (client_id, workflow_id, idempotency_key)`. The per-step dispatch ledger adds tenant, run-step and provider idempotency constraints for outbound deduplication.
- Approved workflow versions are protected by a database trigger; outbound records bind an approved version and matching granted consent evidence. The dispatch safety evaluator is server-only and does not send.
- **WhatsApp Business Compliance:** Proactive outbound WhatsApp messages outside the 24-hour customer care window must use Meta-approved templates and valid opt-in status.
- In Phase 1, `/retention` exposes the workflow, trigger, and run history foundation truthfully without firing background outbound campaigns.

---

## 9. Analytics Architecture

| Metric Domain | Phase 1 Data Source | Future Phase 2+ Scale Source |
| --- | --- | --- |
| **Engagement Metrics** | `whatsapp_messages` (`inbound`, `outbound`, response ratio, thread volume) | `analytics_daily_rollups` + SQL RPCs (removes 50,000-row Node pagination cap) |
| **Customer Intelligence Metrics** | `whatsapp_messages` + `customer_memory` (memory coverage, segment distribution, 7d/30d recency) | `customer_profiles` + `customer_segment_memberships` indexed rollups |
| **Retention & Automation Metrics** | Recency / repeat-engagement cohorts derived from real message timestamps; workflow run summary | `automation_runs` completion, skip, and conversion attribution rollups |
| **Revenue Metrics** | Explicitly gated ("Connect Shopify or commerce integration") — **never simulated** | `commerce_orders` joined to `customer_profiles` & `automation_runs` |

---

## 10. Authentication, Authorisation & Security / RLS

1. **Authentication:** Supabase Auth (PKCE & OTP via `/auth/callback`, refreshed in `src/proxy.ts`). Public marketing, legal, `/api/health`, and `/api/demo-request` routes remain accessible without session redirects.
2. **Workspace Selection & Verification:**
   - Active tenant is persisted in HTTP-only cookie `clientweb_active_business` (cleared on sign-in, callback, and sign-out).
   - Every Server Component data loader and Server Action validates `user.id` + `client_id` against `public.business_users`.
3. **Role-Based Access Control (RBAC):**
   - `owner` / `admin`: Can manage business settings, AI assistant, knowledge base, and (in Phase 2+) integration connections and retention workflows.
   - `staff`: Read-only access to Overview, Customers, Conversations, Engagement, Retention logs, Integrations status, and Analytics.
4. **PostgreSQL Row-Level Security (RLS):**
   - Existing `clients`, `client_settings`, `whatsapp_messages`, `customer_memory`, `business_users` RLS policies remain unchanged.
   - Proposed Phase 2 tables use two `SECURITY DEFINER SET search_path = public, pg_temp` predicates: `public.is_workspace_member(client_id)` and `public.is_workspace_admin(client_id)`.
   - `integration_credentials` has **zero** `anon` or `authenticated` grants (`service_role` only).
   - `demo_leads`, `platform_admins`, and `sales_*` remain strictly isolated under `public.is_platform_lead_admin()` + server allowlist `PLATFORM_LEAD_ADMIN_USER_IDS`.

---

## 11. Error Handling, Retries & Observability

- **Existing WhatsApp Reliability (Protected):** `worker-queue.js` + `001_queue_job_claiming.sql` establish bounded 90s leases (`FOR UPDATE SKIP LOCKED`), exponential backoff + `Retry-After` respect, partial-failure recovery (`reply_status = 'sent'`), DLQ routing (`clientweb-message-dlq`), and 15-minute non-PII cron alerting.
- **Integration Error Classification:** Structured `IntegrationErrorCategory` (`auth_expired`, `rate_limited`, `network_timeout`, `invalid_payload`, `webhook_signature_invalid`, `provider_outage`, `configuration_missing`) ensures transient errors retry with jitter while auth/payload errors pause or alert without infinite loops.
- **PII-Safe Logging:** All worker and server logs mask `wa_id` (`***1234`), redact tokens/emails, and surface sanitized error codes.
- **Health Monitoring:** `/api/health` validates Next.js readiness and Supabase connectivity without leaking secrets or project URLs.

---

## 12. Future Scalability Roadmap

1. **Remove 50,000-Message Dashboard Query Cap:** Replace Node-side pagination in `src/lib/data/dashboard.ts` with PostgreSQL RPCs and cursor-based pagination once `analytics_daily_rollups` and `(client_id, created_at DESC)` indexes are active.
2. **Database-Backed Rate Limiting & Cron Cooldowns:** Move in-memory rate limits (`/api/demo-request`) and isolate alert cooldowns (`worker-queue.js`) to durable KV or PostgreSQL state.
3. **Structured Knowledge Base Scaling:** When tenants exceed the 10,000-character `clients.ai_instructions` budget, migrate FAQs/products into structured KB tables with semantic retrieval (pgvector) while keeping backward compatibility.
4. **Queue & Provider Sharding:** Introduce per-provider outbound rate limiters (Meta Cloud API, Klaviyo, Shopify GraphQL cost buckets) and partitioned `customer_events` storage for high-volume merchants.
