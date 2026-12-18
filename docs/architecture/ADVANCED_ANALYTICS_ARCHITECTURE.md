# Advanced Analytics Architecture

**Status:** metric contracts and additive daily rollup schema only. No analytics dashboard or live aggregation job is being activated.

## Canonical events and formulas

Normalize provider events into `customer_events` with `client_id`, provider, channel, event type, external ID, stable idempotency key, UTC `occurred_at`, profile reference and a minimized source payload. The canonical dotted event names are defined in `src/lib/customer-intelligence/canonical.ts` (including existing `message.inbound`/`message.outbound` values); provider topics map through `provider-mappings.ts`. Do not infer event time from ingestion time or treat an event as a workflow trigger without the explicit trigger mapping. An abandoned checkout is emitted only after the eligibility delay and a fresh non-conversion check.

`src/lib/analytics/metrics.ts` defines formulas and caveats. New customers are profiles whose `first_seen_at` falls in a UTC period; returning customers have at least two valid orders; repeat purchase rate is repeat purchasers divided by purchasers in a stated cohort/window; retention is cohort members with a later valid purchase; churn is an explicitly configured inactivity threshold; average order value is valid revenue divided by valid order count; refunds are summed from the refund ledger. Report gross and net revenue separately once refund policy is fixed. Every measure exposes its period, source watermark, attribution model/window and inclusion policy.

## Dimensions, currency and attribution

Migration 004's `analytics_daily_rollups` supports `channel`, `dimension_type` (`all`, product, category, cohort month, segment, campaign, workflow), `dimension_key`, UTC `metric_date`, currency and `source_watermark`. Uniqueness is `UNIQUE NULLS NOT DISTINCT (client_id, metric_date, channel, dimension_type, dimension_key, currency)`; distinct currencies can never silently merge. The current schema deliberately has two money encodings: `*_cents` fields (`commerce_orders` and rollups) are fixed hundredths, while `*_minor` fields (order items, refunds, variants, attribution) use currency minor units. Writers and aggregators must convert using the currency exponent at the boundary, preserve the ISO currency, and never sum across currencies. This conversion rule is an implementation dependency and is not yet implemented. FX conversion needs an explicit rate source, rate timestamp, reporting currency and immutable conversion policy.

`marketing_attributions` stores the touch event, optional campaign, model, attributed amount, currency and time. Define first-touch, last-touch or multi-touch weights plus conversion window before reporting. Never combine models in one total. Monthly reporting should group the daily grain unless measured workload justifies a separately reviewed monthly aggregate. Product performance should use immutable order-item snapshots, not current catalog titles.

## Aggregation and freshness

Aggregate in bounded SQL jobs or worker batches by tenant and day. Avoid full-table Node scans of `whatsapp_messages`; the current loader has a 50,000-row cap and is a presentation source, not a warehouse. Use keyset/watermark windows, idempotent upserts on the rollup unique key, periodic bounded reconciliation for late arrivals, and per-source watermark/lag indicators. Late events update affected daily partitions and downstream cohorts. For scale, add only evidence-based indexes/materialized views/RPCs after query plans; any security-definer RPC needs fixed `search_path`, explicit `client_id` authorization and least privilege.

RLS on rollups remains `is_workspace_member(client_id)` for reads and service-role-only writes. All joins constrain `client_id`; never join profile/order/campaign IDs without their client component. The new loader should read aggregated rows and page canonical records under RLS rather than pulling broad raw message histories. Retention/deletion, event payload minimization, consent withdrawal and auditability are requirements of any materialized result.

## Limitations in current foundation

The daily table has a fixed set of counter columns; it is not a generic metric key/value store, so every new metric must map to those counters or get a reviewed schema extension. `customer_profiles.lifetime_value_cents` is a single-currency legacy summary and cannot represent cross-currency LTV; compute currency-keyed measures from orders/refunds until a dedicated per-currency profile aggregate exists. Campaign snapshots are metadata only; use Klaviyo reporting and normalized events for performance. Conversion-window attribution requires data and processing not yet implemented. Do not write a rollup until its cents/minor conversion, valid-order policy and currency grouping are covered by tests.
