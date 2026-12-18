# Retention Automation Architecture

**Status:** reusable contracts, a server-only safety evaluator, and unexecuted schema foundation only. No workflow is activated and no automated outbound campaign is authorized.

## Engine shape

```mermaid
stateDiagram-v2
  [*] --> Draft
  Draft --> Validating
  Validating --> PendingApproval: valid definition
  Validating --> Draft: validation errors
  PendingApproval --> Active: authorized approval
  PendingApproval --> Paused: rejected
  Active --> Paused: operator / guardrail
  Active --> Completed
  Active --> Failed: terminal failure
  Paused --> Active: revalidated and resumed
```

```mermaid
flowchart LR
  E[Verified provider or internal event] --> I[Idempotent ingestion]
  I --> T[Trigger matcher]
  T --> C[Typed condition evaluator]
  C --> G[Consent, quiet-hours, frequency, approval gates]
  G --> Q[Durable scheduled run / lease]
  Q --> X[Action adapter]
  X --> L[Step log + outcome event]
  Q --> CF[Existing Cloudflare Queue for WhatsApp handoff]
```

## Contracts and lifecycle

`src/lib/retention/types.ts` is the canonical retention-trigger vocabulary and matches the migration's `automation_workflows.trigger_type` check exactly: `message_received`, `customer_created`, `segment_entered`, `segment_exited`, `first_purchase`, `repeat_purchase`, `order_created`, `order_fulfilled`, `order_cancelled`, `refund_completed`, `checkout_abandoned`, `inactivity_elapsed`, `customer_lifecycle_changed`, `external_event`, and `manual`. Canonical stored customer events use dotted names such as `message.inbound` and `order.created`; `src/lib/integrations/provider-mappings.ts` explicitly maps those event names to retention triggers. First/repeat purchase and inactivity are derived by tenant-scoped history/scheduling. Checkout creation/update never means abandonment; eligibility delay plus a fresh non-conversion check is required. BiteSpeed events stay unmapped until its contract is verified.

Conditions are typed and evaluated against a tenant-scoped canonical snapshot: attributes, valid orders and currency, segments, days since purchase, prior interactions and consent. Currency comparisons require a matching currency. Unknown/missing consent is denied for marketing actions. Actions are adapter calls for WhatsApp, verified Klaviyo endpoints, segment changes and internal notifications. No generic arbitrary URL/script action is permitted.

Definitions move Draft → Validating → Pending Approval → Active. Invalid definitions return to Draft; approval rejection is terminal for that version; Active can move to Paused, Completed or Failed. `automation_workflow_versions` allows trusted server-side draft editing, freezes a snapshot after validation, and uses a database trigger to reject edits or deletes of approved versions and edits to rejected versions. Approval requires a valid pending version and approver metadata. Authenticated users have member SELECT only; writes are reserved to `service_role`. Create a new version for later changes. Archive a workflow with published versions; a cascade delete is intentionally rejected by the version guard. A queued run binds `workflow_version_number`; mutation after enqueue cannot change its executed meaning. Enforce a unique `(client_id, workflow_id, idempotency_key)` before creating a run and persist step attempts/outcomes.

`integration_webhooks` records provider subscription registrations; `integration_webhook_deliveries` records individual tenant-scoped receipts, stable delivery keys, verification/processing status, attempts, errors, normalized-event link and a dead-letter state. Receipt metadata must be an allowlist, never raw headers. Retain a raw body only as a service-role-only AES-256-GCM envelope after signature verification, keyed with tenant/connection associated data; keep only a digest and non-sensitive metadata for rejected signatures. Purge encrypted bodies after successful normalization or within the seven-day maximum using the bounded `purge_expired_integration_webhook_payloads(integer)` function. Scheduling that purge is a deployment dependency and is not enabled here.

`integration_sync_jobs` supports a reclaimable worker lease with owner, random fencing token, expiry and heartbeat. A claim transaction must select due `queued` jobs, due `failed` retries, or `running` jobs whose lease expired using `FOR UPDATE SKIP LOCKED`; then set `running`, a new token/expiry and increment attempts before commit. Heartbeat, checkpoint, completion and failure writes must match both the job ID and current token, and reject expired leases. Persist the same idempotency key across retries; apply bounded exponential backoff and honor provider `Retry-After`. At the maximum attempt count, transition to `dead_letter`. These fields and indexes support recovery; the claim worker is not implemented.

The foundation carries schedule, attempts, leases and cancellation fields on `automation_runs`; a worker claims due rows by `next_action_at`, renews a lease, checks cancellation between steps, and records bounded retries. `idx_automation_runs_due` supports due work; a future claim RPC/queue must use `FOR UPDATE SKIP LOCKED` or equivalent. The current schema has no `scheduled_at` separate from `next_action_at`; treat `next_action_at` as the next eligible action and design due claiming before implementation.

## Non-negotiable dispatch gates

- Check current workspace and `client_id` for workflow, version, run, customer, event and connection at every boundary.
- Before each outbound action, re-check latest channel- and purpose-specific consent, suppression, provider capability, template approval, frequency cap, quiet hours in the customer's IANA time zone, and workspace policy. Missing or stale state fails closed.
- Marketing actions require the newest granted `marketing` evidence for the exact tenant, profile and channel. Transactional actions map to a granted `service` evidence record. A missing record, revoked latest record, mismatched channel, suppression or unsubscribe blocks the action. Provider-specific channel permission is checked independently.
- Require an active workflow and an approved immutable version, any required manual approval, a healthy connected provider and verified capability (or conditional capability plus recorded eligibility). Quiet-hours configuration and IANA time zone must be valid; invalid configuration blocks. Frequency count/window come from a tenant-scoped server query.
- `src/lib/retention/dispatch-safety.ts` is a pure `server-only` pre-dispatch evaluator. It sends nothing. After it allows, create one `automation_dispatch_ledger` row using stable `(client_id, idempotency_key)`, `(run_id, step_index)` and provider idempotency constraints. The database uniqueness is the race-safe duplicate reservation; the evaluator's read alone is not sufficient.
- Reclaim only a `sending` dispatch whose lease expired, fenced by a fresh token. If the provider has no idempotency support and the response is ambiguous, mark the attempt `indeterminate` and require manual review; do not blindly retry a potentially delivered message. Retry only with the same key and within `max_attempts`; terminal failures remain visible for audited replay.
- Manual approval is required by default; campaign-level approval records the immutable version, approver and time. Emergency pause and tenant-wide kill switch must be available.
- Send through the existing WhatsApp Worker/Queue handoff without changing its ingress, processing, queue bindings, secrets or Meta send path. This design adds no dispatcher and sends nothing.
- Apply dedupe at trigger ingestion, run creation, step attempt and provider idempotency key. Use bounded exponential backoff, dead-letter terminal failures and make replay explicit/audited.

`customer_consent_records` stores append-oriented evidence by client, profile, provider, channel, purpose, status, capture method, policy version, source event and time. Authenticated browser roles have no access. The migration grants service-role `SELECT, INSERT` only; a compliance process resolves current status by `recorded_at`, then a stable tie-break, not a profile boolean. The dispatch ledger's composite FK proves the recorded consent row is granted and matches tenant/profile/channel/purpose; the worker must still re-query the latest status immediately before dispatch to cover revocation races. Define data minimization, retention periods, deletion/export behavior and legal holds before retaining evidence.

## Queue integration and rollout

The existing `docs/cloudflare-worker-audit/worker-queue.js` and `QUEUE_SETUP.md` describe the live message worker. Future orchestration should enqueue a signed, minimal, tenant-bound action envelope into a separately tested dispatcher/queue or call the existing queue's established interface; do not deploy code or change live Worker behavior as part of this foundation. Roll out in order: dry-run trigger evaluation; internal notification only; approval-gated single-tenant canary; rate-limited actions; then monitored expansion. Each step requires tests for duplicate deliveries, provider outage, expired lease, cancellation, unsubscribe race, quiet-hours boundary and cross-tenant references.
