# Provider Integration Architecture

**Status:** design and typed contracts only; no Shopify, Klaviyo or BiteSpeed connection is enabled. The existing WhatsApp Worker remains the live messaging plane.

## Shared flow and security boundary

```mermaid
flowchart LR
  P[Provider API / webhook] --> V[Verify signature and tenant connection]
  V --> R[Raw delivery ledger + dedupe]
  R --> N[Provider adapter + canonical mapping]
  N --> C[Customer / commerce / event / consent records]
  C --> A[Automation evaluator]
  C --> M[Daily metrics]
  A -. approval + consent gate .-> W[Existing WhatsApp Worker or supported provider action]
```

Each adapter implements `IntegrationProviderAdapter` behind a server/worker boundary. Browser DTOs never carry tokens or encrypted credentials. Store secrets in the service-role-only vault encrypted using AES-256-GCM with client and connection IDs as authenticated data; OAuth state must be one-time, tenant bound and CSRF checked. Check `client_id` and provider on every lookup. `integration_webhooks` stores subscription registrations; `integration_webhook_deliveries` stores each receipt independently, keyed by `(client_id, connection_id, provider, delivery_key)` with a second unique key for a provider delivery ID when present. Verify the provider signature over raw bytes before trusting provider IDs or normalizing. Use allowlisted receipt metadata only, and store the raw body only in the encrypted service-role-only envelope after verification. Invalid signatures retain a digest/status but no ciphertext. Do not acknowledge a delivery until its durable receipt is recorded.

The delivery ledger captures verification and processing states, attempts, bounded retry time, lease, safe error, normalized event, and dead-letter timestamp. Preserve a digest and provider delivery metadata after successful processing; purge the encrypted body after normalization or within seven days using the bounded service-role function. A scheduler for payload purge is still a deployment dependency. Duplicate deliveries resolve to the existing receipt through the tenant/provider delivery key and never enqueue another normalized event.

The source system remains authoritative for provider-owned customer IDs, catalogues, orders, refunds, checkout and campaign records. ClientWeb owns internal segment/workflow state, consent evidence and its live WhatsApp conversation records. Do not overwrite provider-owned fields with guesses. Resolve identities automatically only through a verified provider ID or explicitly verified normalized email/phone; all identity keys include `client_id`. Ambiguous matches go to manual review.

## Provider capability matrix

| Provider | Verified design facts | Conditional / unknown | Implementation status |
| --- | --- | --- | --- |
| Shopify | OAuth; Admin GraphQL customers, products, orders, refunds, checkouts; webhook HMAC verification; bulk queries for backfill | Protected customer data approval and abandoned-checkout permission/scopes; API version and scopes must be pinned and checked during app review | Planned, no adapter/network calls |
| Klaviyo | OAuth recommended for public integrations; profiles/events/lists/segments and reporting APIs; cursor pagination; rate limits; channel-specific subscription state | System Webhooks API is limited to eligible Advanced KDP customers/app partners; flow webhooks are distinct; send/action capability depends on exact endpoint/scopes | Planned, no adapter/network calls |
| BiteSpeed | Product features are described on the Shopify App Store listing | Public API authentication, scopes, webhooks, event schemas, historical sync and consent APIs are unverified | Blocked on vendor documentation/onboarding |
| WhatsApp Cloud API | Existing ClientWeb Cloudflare Worker and queue are live | This registry entry is a placeholder adapter; don't route the existing Worker through it | Existing infrastructure remains unchanged |

Provider docs: [Shopify authentication](https://shopify.dev/docs/apps/build/authentication-authorization), [access tokens](https://shopify.dev/docs/apps/build/authentication-authorization/access-tokens), [webhook verification](https://shopify.dev/docs/apps/build/webhooks/verify-deliveries), [GraphQL limits](https://shopify.dev/docs/apps/build/apis/graphql-admin/rate-limits), [bulk operations](https://shopify.dev/docs/apps/build/apis/graphql-admin/bulk-operations/queries), [abandoned checkout](https://shopify.dev/docs/api/admin-graphql/latest/objects/AbandonedCheckout); [Klaviyo authentication](https://developers.klaviyo.com/en/docs/authenticate_), [API reference](https://developers.klaviyo.com/en/reference), [rate limits](https://developers.klaviyo.com/en/docs/rate_limits_and_error_handling), [webhooks](https://developers.klaviyo.com/en/reference/webhooks), [reporting](https://developers.klaviyo.com/en/reference/reporting), [consent](https://developers.klaviyo.com/en/docs/collect_email_and_sms_consent_via_api); [BiteSpeed product listing](https://apps.shopify.com/bitespeed-fb-messenger-chatbot) (not API documentation).

## Canonical event mapping

`src/lib/customer-intelligence/canonical.ts` owns the canonical stored-event type. Its dotted names preserve the live WhatsApp timeline values (`message.inbound`, `message.outbound`) and add commerce, consent, segment and lifecycle events. `src/lib/retention/types.ts` separately owns the exact trigger vocabulary constrained by migration 004. `src/lib/integrations/provider-mappings.ts` maps verified provider topics to canonical events and, where appropriate, to triggers. A canonical event does not automatically trigger a workflow. Shopify checkout creation/update maps only to `checkout.opened`/`checkout.updated`; the internal eligibility and non-conversion process may later emit `checkout.abandoned`. Klaviyo metric/profile mappings remain conditional on account payload semantics and duplicate-source policy. BiteSpeed event mappings remain `unverified` and null until vendor documentation is obtained. The existing WhatsApp Worker mapping is descriptive and does not change Worker behavior.

## Provider implementation checklists

### Shopify

- Register an app with least-privilege OAuth scopes. `read_customers`, `read_orders`, and `read_products` are baseline candidates; abandoned checkout requires `read_orders` plus shop permission `manage_abandoned_checkouts`. Review protected customer-data access before requesting customer PII. Avoid invented `read_checkouts` scopes.
- Pin a supported Admin GraphQL API revision and schedule upgrades. Use cursor pagination and bulk operations for initial backfill; resume incremental sync from provider update cursors/watermarks. Reconcile periodically against provider state.
- Subscribe only to required GraphQL webhook enum topics (customer/product/order/refund/checkout). Verify `X-Shopify-Hmac-Sha256` over raw bytes in constant time before parsing. Track delivery IDs and reject duplicate processing.
- Normalize product/variant snapshots, customer identity, order lifecycle, refunds and checkout. Mark a checkout abandoned only after a policy delay and a fresh non-conversion check.
- Respect cost-based GraphQL throttling and retry after provider guidance; keep per-store queues and cursor state independent.

### Klaviyo

- Use OAuth for third-party installation; server-side private keys are an account-owner alternative only. Ask only for needed scopes. Current API reference revision is `2026-10-15`; pin a supported revision at build time and retain request IDs/errors.
- Backfill profiles/lists/segments/events with cursor pagination, then reconcile incremental changes. Use Reporting API for campaign/flow/form/segment measures; do not pretend a campaign metadata row is performance data.
- Store email and SMS subscription state separately. Ingest each grant/revocation as consent evidence with source, timestamp, channel and purpose. Unknown consent suppresses marketing.
- Treat system webhooks as conditional on account/app eligibility. Confirm endpoint support before implementation; authenticate provider signatures/secrets before accepting payloads. Handle burst and steady 429 limits with `Retry-After` and bounded retry.
- A provider action is allowed only after endpoint/scopes, suppression rules and approval are verified; a marketing-capability label alone never authorizes a send.

### BiteSpeed

- Obtain vendor-issued API, webhook, identity, pagination, event and consent specifications plus sandbox access. Confirm whether the Shopify app exposes a supported external API to this ClientWeb tenant.
- Verify webhook signing and replay semantics, stable customer/conversation/order IDs, backfill limits, rate limits, retention and deletion behavior before designing normalization.
- Until those facts are documented, capability flags remain `unverified`, auth/scopes/topics remain vendor-defined/empty, and no data sync or message action is available.

## Resilience and observability

Sync jobs need a durable cursor, start/end watermark, attempt counter, lease owner, random lease token, expiry, heartbeat, bounded retry time, idempotency key, safe error code, request ID and last successful checkpoint. Claim due queued/failed jobs or expired running jobs in one `FOR UPDATE SKIP LOCKED` transaction; increment the attempt and replace the lease token before commit. Fence every checkpoint/completion/failure write by that token. A crashed worker is reclaimable when its lease expires. Use bounded exponential backoff, honor `Retry-After`, and transition exhausted jobs to `dead_letter`. A dead-letter item is manually replayable after correction, preserving its idempotency key. Log redacted metadata only. Alert on expired credentials, signature failures, persistent throttling, stale cursors and lag. Keep raw payload retention bounded and apply client deletion/export policy. No provider API calls or live connections are implemented by this architecture change.
