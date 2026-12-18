# ClientWeb Phase 4 Implementation Plan

**Repository:** `/Users/shubham/Desktop/Dust/ClientWeb/clientweb-dashboard`  
**Target Environment:** Existing ClientWeb Supabase Project (`PostgreSQL 17.12`), Next.js App Router Dashboard, and additive background workers/queues  
**Scope Note:** This document is a staged execution blueprint only. **No provider integrations, live SQL migrations, or automation dispatchers are implemented in Phase 3B.**

---

## Architecture & Safety Principles

1. **Additive Only:** Never alter or drop existing production tables (`clients`, `business_users`, `client_settings`, `whatsapp_messages`, `customer_memory`, `whatsapp_message_jobs`, `demo_leads`, `platform_admins`) or modify existing Cloudflare Worker WhatsApp ingestion/reply flows.
2. **Strict Tenant Isolation:** Every query, backfill, webhook handler, and background job must scope by `client_id` (`TEXT`) and verify workspace membership/role (`owner`, `admin`, `staff`) or `service_role` + signed webhook verification.
3. **Zero Browser Credential Exposure:** `integration_credentials` remains `service_role`-only; all secrets are encrypted with AES-256-GCM + tenant AAD (`src/lib/integrations/credentials.ts`).
4. **No Fake States:** Never display an integration, sync job, or automation workflow as active/connected unless backed by persisted, verified database state.

---

## Stage 1: Safely Apply and Verify the New Database Foundation

- **Dependencies:**
  - Operator review and explicit authorization of `docs/migrations/004_retention_platform_foundation.sql` and `docs/architecture/PHASE_3_PRODUCTION_PREFLIGHT.md` *(role attributes, `column_privileges`, `routine_privileges`, and `public` trigger scope verified in Phase 3B)*.
  - Verified Supabase PITR/snapshot backup.
- **Files and Modules Involved:**
  - `docs/migrations/004_retention_platform_foundation.sql`
  - `docs/architecture/PHASE_3_PRODUCTION_PREFLIGHT.md`
  - `src/types/database.ts` *(additive TypeScript row/insert/update definitions added only after live DDL verification)*
- **Database Changes:**
  - After separate review and authorization, execute `004_retention_platform_foundation.sql` inside its single `BEGIN; ... COMMIT;` transaction to create the 25 additive retention tables, 6 functions, 42 triggers, 42 named performance indexes, grants, and 28 RLS policies.
- **Security Requirements:**
  - Run the standalone read-only catalog audit in `docs/migrations/004_pre_migration_audit.sql`; verify all 25 tables, RLS, 63 foreign keys, all constraint counts/definitions, policies, indexes, grants and triggers, including no browser access to credentials, consent evidence, webhook receipts or dispatch records.
  - Verify existing WhatsApp messaging, auth login, workspace switching, and `/leads` admin isolation remain unaffected.
- **Tests Required:**
  - Post-migration SQL smoke verification (read-only catalog queries) + re-run `tests/retention-database-security.test.mjs`, `tests/leads-security.test.mjs`, and `docs/cloudflare-worker-audit/worker-queue.test.mjs`.
- **Rollback Strategy:**
  - Only under a separately reviewed rollback plan, enumerate all 25 migration-owned tables in reverse dependency order, six functions, 42 triggers and named indexes. Do not use a wildcard `CASCADE` without checking dependent objects and do not drop production tables. Once live evidence or dispatch records exist, export/retention obligations must be resolved before rollback. No rollback SQL is executed in this plan.

---

## Stage 2: Customer Identity Backfill from Existing WhatsApp Messages & Customer Memory

- **Dependencies:**
  - Stage 1 applied and verified in Supabase.
  - Existing read-only sources: `public.whatsapp_messages` (`client_id`, `wa_id`) and `public.customer_memory` (`client_id`, `wa_id`, `memory`, `metadata`).
- **Files and Modules Involved:**
  - `src/lib/customer-intelligence/identity.ts` *(existing resolution primitives)*
  - `src/lib/customer-intelligence/backfill.ts` *(new idempotent, chunked `service_role` backfill module)*
  - `scripts/backfill-whatsapp-identities.mjs` *(or admin-gated CLI/job runner with `--dry-run` and `--client-id` scoping)*
- **Database Changes:**
  - Additive inserts only into `customer_profiles` and `customer_identities`, using the actual columns: `customer_profiles.whatsapp_wa_id`; and in `customer_identities`, `provider = 'whatsapp'`, `identity_type = 'whatsapp_wa_id'`, `normalized_value` for the normalized WhatsApp ID, `raw_value` for the source value, and `verified = true`.
  - Zero writes or alterations to `whatsapp_messages` or `customer_memory`.
- **Security Requirements:**
  - Execute strictly via `service_role` in a server-side/CLI context; never trust client-supplied `client_id`.
  - `customer_identities` enforces `UNIQUE (client_id, identity_type, normalized_value)` and a composite foreign key `(customer_profile_id, client_id)`; use that actual uniqueness key for idempotent identity inserts. There is no `external_id` column or `(client_id, provider, external_id)` unique constraint.
  - `customer_profiles` deduplicates active WhatsApp IDs with the partial unique index on `(client_id, whatsapp_wa_id)` where `whatsapp_wa_id IS NOT NULL AND merged_into_profile_id IS NULL`. Resolve profiles by `client_id` and normalized WhatsApp ID before insertion; handle concurrent conflicts against that partial index explicitly. Do not assume a plain PostgREST `on_conflict` target for the partial index.
- **Tests Required:**
  - Dry-run and idempotency tests: running backfill twice produces identical row counts, zero duplicate profiles, zero cross-tenant links, and handles workspaces where `wa_id` exists only in `whatsapp_messages` or only in `customer_memory`.
- **Rollback Strategy:**
  - Neither target table has a `metadata` provenance column. Record the IDs created by each backfill batch in a durable run manifest outside these tables. Before Stage 3 or any other writes create dependencies, rollback only those run-created identity/profile rows, in dependency order, after confirming no later data references them. Never truncate either table as a general rollback. Legacy WhatsApp tables remain untouched.

---

## Stage 3: Unified Customer Profiles and Customer Timelines

- **Dependencies:**
  - Stage 2 backfill complete.
- **Files and Modules Involved:**
  - `src/lib/data/retention-platform.ts` *(extend read queries from `customer_memory`/`whatsapp_messages` to merge `customer_profiles`, `customer_identities`, `customer_events`, `commerce_orders`, and `customer_segment_memberships`)*
  - `src/components/customers/CustomerIntelligenceWorkspace.tsx`
  - `src/app/(dashboard)/customers/page.tsx` and `src/app/(dashboard)/customers/[profileId]/page.tsx` *(profile detail & timeline view)*
  - `src/app/api/customers/[profileId]/route.ts` *(authenticated, admin/owner-scoped updates limited to granted descriptive profile fields)*
- **Database Changes:**
  - None (uses Stage 1 schema). Authenticated admins may update only the columns granted by the migration: `display_name`, `first_name`, `last_name`, `locale`, `timezone`, `communication_preference`, `preferences`, `attributes`, and `updated_at`, subject to `is_workspace_admin(client_id)` RLS. Do not read or write `full_name`, `marketing_opt_in`, `whatsapp_opt_in`, `tags`, or `metadata`; those columns do not exist. Defer notes and consent mutation until an approved data source and schema are designed.
- **Security Requirements:**
  - Queries run under user-scoped Supabase client (RLS enforced via `is_workspace_member(client_id)`).
  - Profile mutations check `is_workspace_admin(client_id)` (`owner` or `admin` only; `staff` is read-only).
- **Tests Required:**
  - Role-based access tests (`staff` denied profile edit, `owner`/`admin` allowed in own workspace only), cross-tenant 404/denial tests, and timeline merge tests.
- **Rollback Strategy:**
  - Revert dashboard read path in `src/lib/data/retention-platform.ts` back to `customer_memory` + `whatsapp_messages` fallback; no DB rollback required.

---

## Stage 4: Shopify Integration and Webhook Ingestion

- **Dependencies:**
  - Stage 1 schema (`integration_connections`, `integration_credentials`, `integration_webhooks` subscription records, `integration_webhook_deliveries` receipt records, `integration_sync_jobs`, `commerce_orders`, `customer_events`).
  - `INTEGRATION_CREDENTIALS_ENCRYPTION_KEY` configured in server environment.
- **Files and Modules Involved:**
  - `src/lib/integrations/providers/shopify.ts` *(provider adapter implementing `IntegrationProvider`)*
  - `src/lib/integrations/credentials.ts` *(AES-256-GCM envelope storage into `integration_credentials`)*
  - `src/app/api/integrations/shopify/connect/route.ts` & `callback/route.ts` *(OAuth/Admin API connection lifecycle for `owner`/`admin`)*
  - `src/app/api/webhooks/shopify/[connectionId]/route.ts` *(HMAC-SHA256 verification + idempotent `integration_webhook_deliveries` insert; `integration_webhooks` remains the subscription registry)*
  - `src/components/integrations/*` & `src/app/(dashboard)/integrations/page.tsx`
- **Database Changes:**
  - None (uses Stage 1 tables; future partial unique index inserts on `integration_connections` use explicit lookup + insert/update or SQL RPC rather than PostgREST `on_conflict`).
- **Security Requirements:**
  - Mandatory `X-Shopify-Hmac-Sha256` constant-time verification before trusting delivery IDs or storing payload ciphertext. Store allowlisted metadata only; rejected signatures retain a digest/status without raw ciphertext.
  - OAuth state cookie + CSRF validation + `owner`/`admin` role check on connect/disconnect.
  - Credentials encrypted with `client_id` + `connection_id` AAD and written only via `service_role`; never returned in API responses.
- **Tests Required:**
  - Invalid HMAC rejection (`401`), duplicate `external_event_id` idempotency, cross-tenant `connectionId` isolation, credential non-exposure checks, and Shopify order/customer normalization unit tests.
- **Rollback Strategy:**
  - Disable Shopify webhook endpoint via feature flag or mark `integration_connections.status = 'disconnected'`, unregister webhooks, and revert provider registration in `src/lib/integrations/registry.ts`.

---

## Stage 5: Klaviyo Integration

- **Dependencies:**
  - Stage 1 schema and Stage 4 webhook/credential pattern proven.
- **Files and Modules Involved:**
  - `src/lib/integrations/providers/klaviyo.ts` *(profile/list/metric sync & webhook/event normalization)*
  - `src/app/api/integrations/klaviyo/connect/route.ts`
  - `src/app/api/webhooks/klaviyo/[connectionId]/route.ts`
  - `src/lib/integrations/registry.ts`
- **Database Changes:**
  - None (uses `integration_connections`, `integration_credentials`, `integration_webhooks`, `integration_sync_jobs`, `customer_profiles`, `customer_identities`, `customer_events`).
- **Security Requirements:**
  - Private API keys / OAuth tokens encrypted at rest in `integration_credentials` (`service_role` only); `owner`/`admin` gated setup; webhook signature/shared-secret verification.
  - Rate-limit backoff and cursor-based `integration_sync_jobs` state tracking.
- **Tests Required:**
  - Credential encryption/redaction tests, email/phone identity normalization tests without cross-tenant leaks, and sync job retry/backoff tests.
- **Rollback Strategy:**
  - Disconnect active Klaviyo `integration_connections` rows and disable provider routes/flags.

---

## Stage 6: BiteSpeed Integration

- **Dependencies:**
  - Stage 1 schema, Stage 2 WhatsApp identity resolution, and Stage 4/5 integration pipeline patterns.
- **Files and Modules Involved:**
  - `src/lib/integrations/providers/bitespeed.ts` *(WhatsApp/commerce engagement event adapter)*
  - `src/app/api/integrations/bitespeed/connect/route.ts`
  - `src/app/api/webhooks/bitespeed/[connectionId]/route.ts`
  - `src/lib/integrations/registry.ts`
- **Database Changes:**
  - None (uses Stage 1 tables, including the separate webhook delivery ledger; maps phone/`wa_id` identities to `customer_identities`).
- **Security Requirements:**
  - Signed webhook/token verification before persistence; strict `client_id` isolation so BiteSpeed WhatsApp events never collide with direct ClientWeb WhatsApp Cloud API Worker records (`whatsapp_messages`).
- **Tests Required:**
  - Webhook auth rejection, idempotency on `external_event_id`, phone/`wa_id` normalization, and non-interference with existing Cloudflare Worker `whatsapp_messages`.
- **Rollback Strategy:**
  - Pause/disconnect BiteSpeed `integration_connections` and disable ingestion route; existing Cloudflare Worker WhatsApp pipeline remains completely unaffected.

---

## Stage 7: Canonical Customer Event Processing

- **Dependencies:**
  - Stages 2–6 (verified webhook deliveries and sync jobs normalizing into `customer_events`; `integration_webhooks` is only subscription state).
- **Files and Modules Involved:**
  - `src/lib/customer-intelligence/event-processor.ts` *(canonical event validator, identity linker, profile rollup updater, segment membership evaluator)*
  - `src/lib/integrations/sync-runner.ts` *(claim/process/retry `integration_sync_jobs` and `integration_webhook_deliveries`)*
  - `src/app/api/internal/retention/process-events/route.ts` *(authenticated cron/worker endpoint protected by `CRON_SECRET` / `service_role`)*
- **Database Changes:**
  - Writes normalized rows to `customer_events`, updates `customer_profiles.total_orders`, `customer_profiles.lifetime_value_cents`, and `customer_profiles.last_seen_at`, and updates `customer_segment_memberships`. The profile schema has no `total_spent_minor` or `last_order_at`; currency-specific aggregation must respect `customer_profiles.currency` and `lifetime_value_cents` before writing a single-currency total.
- **Security Requirements:**
  - Internal processor endpoint fails closed when secret is missing or invalid; uses `customer_events`' actual `UNIQUE (client_id, provider, idempotency_key)` constraint to prevent duplicate event ingestion. Aggregate updates must be idempotent independently so retries cannot double-count revenue or orders.
  - Strict `client_id` scoping on every identity lookup and profile aggregate update.
- **Tests Required:**
  - Event idempotency tests, out-of-order event timestamp tests, segment rule evaluation tests (`customer_segments`), and aggregate accuracy tests for the existing profile fields (`total_orders`, `lifetime_value_cents`, `last_seen_at`).
- **Rollback Strategy:**
  - Pause event-processing work; replay only verified, unexpired encrypted bodies from `integration_webhook_deliveries`. Bodies may already have been purged after normalization or the seven-day maximum, so preserve event idempotency and obtain provider re-sync where a replay source has expired.

---

## Stage 8: Retention Automation Engine

- **Dependencies:**
  - Stage 7 canonical `customer_events` stream and `automation_workflows` / `automation_workflow_versions` / `automation_runs` / `automation_step_logs` / `automation_dispatch_ledger` tables, plus `customer_consent_records`.
- **Files and Modules Involved:**
  - `src/lib/retention/engine.ts` *(canonical trigger mapping, quiet-hours/consent checks, idempotent run creation, per-step dispatch ledger reservation and step execution)*
  - `src/lib/retention/actions/*` *(channel dispatch adapters with explicit opt-in & rate-limit guards)*
  - `src/app/api/retention/workflows/route.ts` & `[workflowId]/route.ts` *(`owner`/`admin` CRUD)*
  - `src/components/retention/*` & `src/app/(dashboard)/retention/page.tsx`
- **Database Changes:**
  - None (uses Stage 1 `automation_workflows`, `automation_workflow_versions`, `automation_runs`, `automation_step_logs`, and `customer_consent_records`).
- **Security Requirements:**
  - Consent evidence lives in `customer_consent_records` and is unavailable to authenticated browser roles; only trusted service-role processes receive `SELECT, INSERT`. Re-read latest exact tenant/profile/channel evidence before every action; marketing maps to `marketing` consent and transactional maps to `service`. Suppression, unsubscribe, channel permission and required approval must all pass. Unknown, stale or revoked evidence blocks the action.
  - Pin each dispatch to an approved immutable workflow version. The version trigger rejects edit/delete of published rows; RLS exposes member SELECT only and service-role writes. Use `automation_dispatch_ledger` with unique `(client_id, idempotency_key)`, `(run_id, step_index)` and provider idempotency keys. Serialize frequency-cap reservation and dispatch-row insertion in one transaction under a customer-profile row lock; evaluator reads alone cannot prevent concurrent cap overrun.
  - The server-only `evaluateOutboundDispatchSafety()` checks tenant match, latest consent evidence, channel permission, suppression/unsubscribe, active workflow and approved version, manual approval, quiet hours/time zone, frequency cap, duplicate reservation, and connected/healthy provider capability. It never sends. `next_action_at`, attempts, cancellation and leases support scheduled work, but claim workers are not implemented.
  - Claim with `FOR UPDATE SKIP LOCKED`; fence progress by a fresh lease token. Reclaim expired worker leases, use bounded backoff and `Retry-After`, dead-letter exhausted attempts, and require manual review for ambiguous provider outcomes without provider idempotency. These are implementation requirements, not deployed behavior.
  - Only `owner`/`admin` can activate/pause/edit `automation_workflows`; `staff` is read-only.
- **Tests Required:**
  - Consent opt-out blocking tests, `automation_runs` idempotency tests, step failure/retry logging tests (`automation_step_logs`), and RBAC tests (`staff` denied workflow mutation).
- **Rollback Strategy:**
  - Set `automation_workflows.status = 'paused'` globally or per-workspace and disable the dispatch cron/worker; in-flight runs stop safely at the next step boundary.

---

## Stage 9: Analytics Aggregation and Reporting

- **Dependencies:**
  - Stages 3, 7, and 8 producing verified `customer_profiles`, `customer_events`, `commerce_orders`, and `automation_runs`.
- **Files and Modules Involved:**
  - `src/lib/analytics/aggregator.ts` *(daily bucket aggregation into `analytics_daily_rollups`)*
  - `src/lib/data/retention-platform.ts` *(dashboard analytics queries scoped to `client_id`)*
  - `src/components/analytics/*` & `src/app/(dashboard)/analytics/page.tsx`
- **Database Changes:**
  - Service-role upserts into `analytics_daily_rollups` using its actual `UNIQUE NULLS NOT DISTINCT (client_id, metric_date, channel, dimension_type, dimension_key, currency)` key. The schema has fixed daily counters, `attributed_revenue_cents`, dimensions (`all`, product, category, cohort_month, segment, campaign, workflow), and optional ISO currency. Do not combine currencies; non-monetary rows use NULL currency, while monetary rows are keyed by currency.
  - The schema uses both `*_cents` fixed-hundredths fields and `*_minor` currency-exponent fields. Convert between them using the ISO currency exponent at the writer/aggregation boundary; do not sum currencies. `customer_profiles.lifetime_value_cents` is a legacy single-currency summary, not an authoritative cross-currency LTV source. Derive monthly reports from daily aggregates unless measured scale justifies a reviewed monthly table.
- **Security Requirements:**
  - Dashboard reads use authenticated RLS (`is_workspace_member(client_id)`).
  - Revenue metrics (`commerce_orders`) render only when verified commerce data exists (`total_orders > 0`), never fabricated or estimated.
- **Tests Required:**
  - Daily rollup idempotency tests (re-running aggregation for a date overwrites cleanly without double counting), multi-currency/minor-unit formatting tests, and tenant isolation tests.
- **Rollback Strategy:**
  - Disable rollup cron and fall back to on-demand empty/WhatsApp-only metrics in `src/lib/data/retention-platform.ts`; `analytics_daily_rollups` rows can be recomputed deterministically at any time.

---

## Schema facts for implementation

Use the migration's actual columns: identity uniqueness is `(client_id, identity_type, normalized_value)`; active WhatsApp/email/phone profile uniqueness is enforced by partial indexes; consent records store provider, channel, purpose, status, capture method, policy version, source event and timestamps; commerce is split into products, variants, orders, items, refunds and checkouts; attribution references tenant-scoped order, event and optional campaign; workflow runs bind immutable versions. There are no generic `full_name`, `marketing_opt_in`, `whatsapp_opt_in`, `metric_key`, `total_spent_minor`, or `last_order_at` columns. Do not assume these fields or constraints in implementation.
