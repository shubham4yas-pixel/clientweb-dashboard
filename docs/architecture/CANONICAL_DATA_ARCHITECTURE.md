# Canonical Customer and Commerce Data Architecture

**Status:** tenant-scoped types, mapping descriptors and an unexecuted additive migration. Provider synchronization is not implemented.

## Data flow

```mermaid
flowchart LR
  SH[Shopify] --> ID[Identity link]
  KL[Klaviyo] --> ID
  BS[BiteSpeed: contract unknown] --> ID
  WA[Existing WhatsApp Worker] --> EV[Canonical events]
  ID --> CU[customer_profiles + customer_identities]
  SH --> CO[products / variants / orders / items / refunds / checkouts]
  KL --> CA[consent evidence + campaign snapshots + events]
  BS -. only after vendor contract .-> CU
  CO --> EV
  CU --> SEG[segments / membership]
  EV --> AUT[versioned workflow + execution]
  EV --> ANA[attribution + daily rollups]
  AUT --> ANA
```

## Records, ownership and mapping

| Canonical record | Storage | Authority and identity rule |
| --- | --- | --- |
| Customer | `customer_profiles` | ClientWeb profile is a workspace aggregate; provider profile remains authoritative for provider-owned fields. |
| Identity | `customer_identities` | Provider + identity type + normalized value unique per `client_id`; provider-issued IDs or explicitly verified normalized email/phone only. |
| Product/variant | `commerce_products`, `commerce_product_variants` | Shopify/vendor source owns current catalog. Keep snapshots and a `client_id` composite relation. |
| Order/item/refund | `commerce_orders`, `commerce_order_items`, `commerce_refunds` | Commerce provider owns lifecycle and monetary facts. Store minor units and ISO currency; line item title/category/price snapshots remain stable. |
| Checkout | `commerce_checkouts` | Provider owns checkout; an open checkout is not abandoned until provider eligibility delay and non-conversion check. |
| Event | `customer_events` | Provider owns source event; ClientWeb owns normalized key/type and immutable receipt lineage. Unique `(client_id, provider, idempotency_key)`. Canonical event type names are defined in `canonical.ts`; an event triggers automation only through an explicit mapping to the migration's canonical trigger enum. |
| Webhook subscription / delivery | `integration_webhooks` / `integration_webhook_deliveries` | Subscription configuration is separate from each receipt. Deliveries are tenant/provider keyed, signature-verified, retryable and dead-letterable; verified raw bodies are encrypted and purged after normalization or within seven days. |
| Consent | `customer_consent_records` | Evidence ledger keyed by client/profile/channel/purpose/time/source; missing or ambiguous consent is unknown and suppresses marketing. |
| Campaign / attribution | `marketing_campaigns`, `marketing_attributions` | Campaign provider owns metadata/report data; attribution stores a declared model, event, amount and currency. |
| Segment | `customer_segments`, `customer_segment_memberships` | ClientWeb owns rules and membership snapshots; provider-synced segment is source-tagged and not silently authoritative. |
| Workflow/execution | `automation_workflows`, `automation_workflow_versions`, `automation_runs`, `automation_step_logs`, `automation_dispatch_ledger` | ClientWeb owns reviewed definitions and execution ledger. Approved versions are database-immutable; each outbound step pins approved version, same-tenant run/profile/granted consent, and stable internal/provider idempotency keys. |
| Metrics | `analytics_daily_rollups` | Derived and reproducible from canonical data; partition by client/day/channel/dimension/currency. |

`src/lib/customer-intelligence/canonical.ts` carries pure tenant-aware DTOs and the canonical dotted event vocabulary. This preserves existing WhatsApp event names while adding normalized provider events. `provider-mappings.ts` documents source mappings and maps canonical events to the separate migration-defined automation trigger vocabulary without making API calls. Shopify checkout-open/update events do not mean abandonment; Klaviyo event mappings require account-level confirmation; BiteSpeed remains unmapped. Merge identities only within one tenant. Deterministic provider IDs can attach a source identity; shared household phones/emails and inferred matches require review. A profile merge creates an audited alias/tombstone strategy before mutation; preserve original provider identifiers and avoid reassigning `client_id`.

## Tenant integrity and lifecycle

Every tenant-owned relation uses composite foreign keys including `client_id` (and provider where a connection is provider-bound). Parent deletion behavior is explicit: customer deletion nulls optional event/order/checkout/run profile links or cascades true dependent detail rows; product deletion nulls optional historical order-item product links while snapshots remain; workflow deletion cascades versions/runs/step logs; connection deletion cascades provider snapshots and ingestion state. Validate those cascades against retention/legal needs before production use. Consent and event retention must be governed by documented export/deletion policy.

RLS isolates member reads and admin writes for configuration. Credentials, consent evidence, webhook delivery bodies and outbound dispatch records are service-role-only. Integration, event, order, run and analytics writes are service-role only. `client_id` immutability triggers and database composite foreign keys defend against cross-tenant mismatches independently of application checks. The append-only consent table is re-read immediately before a send; its dispatch-ledger FK preserves the exact granted evidence reference and the unique dispatch constraints close concurrent duplicate races.

## Provider mapping checklist

- **Shopify:** customer ID → identity; product/variant → catalog; order → order + item snapshots; refund → refund ledger; checkout → checkout; webhooks → event ledger. Match on verified IDs; use phone/email only when provider verification supports it.
- **Klaviyo:** profile ID → identity; profile properties → curated attributes; metrics/events → event ledger; lists/segments → provider-synced segment metadata; subscriptions → consent ledger; campaign/flow reports → campaign snapshot and attributed aggregates. Distinguish the system webhook API from flow webhook actions.
- **BiteSpeed:** do not map until vendor documents stable identity keys, source event IDs, API/webhook auth, consent and history behavior. Current mapping is explicitly unverified.
- **WhatsApp:** existing Worker remains authoritative for production message processing and writes; no re-routing or behavior changes.
