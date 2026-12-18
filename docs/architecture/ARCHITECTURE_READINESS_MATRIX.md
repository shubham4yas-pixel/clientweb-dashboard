# Architecture Readiness Matrix

**Target:** Existing ClientWeb Supabase project only. This is a preparation report; no migration execution, connection, deployment or provider activation occurred.

| Area | Current foundation | Ready now? | Remaining before activation |
| --- | --- | --- | --- |
| WhatsApp | Existing Cloudflare Worker, queue/DLQ and message path live | Yes for existing behavior only | Preserve as-is; any new handoff requires isolated integration and canary tests |
| Integration contracts | Registry, adapter interfaces, encrypted credential primitives and sync/webhook models exist; registry truthfulness corrected | No live Shopify/Klaviyo/BiteSpeed | Implement provider adapters, OAuth/callback security, webhook ingress, cursors, retries, reconciliation, observability |
| Shopify | Official APIs support catalog/customer/order/checkout/refund data and verified webhooks | Design ready; connection not ready | App review/scopes, protected customer-data access, shop abandoned-checkout permission, pinned API revision, sandbox and webhook tests |
| Klaviyo | Profiles, event/list/segment/reporting APIs and consent state documented; pagination/rate limits documented | Design ready; connection not ready | OAuth/app scopes, endpoint eligibility, pinned API revision, account-specific verification and sandbox tests |
| BiteSpeed | Shopify App Store listing verifies product claims only | No | Obtain vendor API/auth/webhook/consent/sync contract and sandbox. Capability remains unverified. |
| Canonical data | Customer identities/events, products/variants, orders/items/refunds/checkouts, consent, campaigns, attribution and segments specified | Schema ready for review | Execute reviewed migration only after independent preflight/approval; provider normalization and merge review tooling remain |
| Retention engine | Workflow/run/step plus dispatch ledger; immutable approved versions, sync-job leases, canonical trigger/event mappings and server-only guard | No outbound operation | Validation compiler, serialized frequency-cap reservation, durable claim workers, dry run, kill switch, external provider eligibility and deployment scheduling |
| Analytics | Daily rollup with dimensions/currency; metric definitions and attribution records | No production reports | SQL aggregation, source watermarks, late-event reconciliation, cohort and model/window policy; never combine currencies |
| Security | Composite tenant keys, RLS, service-role-only writes/credentials/consent, browser read scopes | Review required before SQL | Execute static preflight against the current target only after approval; validate live privilege/policy baseline |

## Proposed migration inventory

Unexecuted `docs/migrations/004_retention_platform_foundation.sql` defines **25 additive retention tables**, **42 named performance indexes**, **63 foreign keys**, **28 RLS policies**, **6 functions**, and **42 triggers** (updated-at, client-id immutability, and published-version protection). It keeps the eight established production tables and existing Worker behavior outside its DDL target. `docs/migrations/004_pre_migration_audit.sql` is a SELECT-only catalog review; its output must be reviewed before any future authorization. No SQL was executed for this work.

## Delivery sequence

1. Review and independently verify the static migration/audit and current production baseline; obtain explicit authorization before any future execution.
2. Apply schema only in a separately approved task; verify every table, privilege, policy, key, trigger, function and existing production invariant.
3. Backfill WhatsApp identity in dry-run, chunked, tenant-scoped batches with a manifest and reversible provenance.
4. Deliver canonical profile/timeline read paths, then Shopify adapter, then Klaviyo adapter; test isolation, HMAC/signature, idempotency, pagination, rate limits and replay.
5. Resolve BiteSpeed vendor API unknowns before writing an adapter.
6. Add event processing and consent reconciliation; test opt-out races and historical policy. Schedule bounded webhook-payload purging.
7. Run automation in dry-run and internal-notification modes, then approval-gated single-tenant canary. Serialize frequency-cap checks and dispatch reservations; do not enable sends by default.
8. Build SQL/worker-based bounded analytics with per-currency rollups, model/window disclosure and late-data recompute.

## Dependencies and blockers

- BiteSpeed API integration is blocked on vendor-issued documentation, credentials through an approved secret channel, event examples and sandbox access.
- Shopify customer data and abandoned checkout access depend on app review, protected data approvals and store permission.
- Klaviyo System Webhooks depend on account/app eligibility; reporting endpoints and channel scopes must be verified for the selected account.
- Consent law, retention periods, data subject deletion/export, FX source/policy, attribution windows and campaign approval ownership require product/legal decisions before activation.
- Sync/webhook/dispatch claim workers, latest-consent reads, transactional frequency-cap reservation, conditional provider capability checks, and the seven-day payload-purge scheduler remain unimplemented. The dispatch evaluator is a static server-side guard only.
- The migration is unexecuted, and none of the new adapters, workers, automation dispatchers or analytics aggregators are operational.

## Evidence

See [provider integration architecture](PROVIDER_INTEGRATION_ARCHITECTURE.md), [retention automation architecture](RETENTION_AUTOMATION_ARCHITECTURE.md), [advanced analytics architecture](ADVANCED_ANALYTICS_ARCHITECTURE.md), [canonical data architecture](CANONICAL_DATA_ARCHITECTURE.md), and the [Phase 4 implementation plan](PHASE_4_IMPLEMENTATION_PLAN.md). Provider references and verified/conditional boundaries are listed in the integration document.
