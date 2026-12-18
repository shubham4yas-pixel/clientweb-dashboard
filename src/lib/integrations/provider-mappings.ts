import type { CanonicalProvider } from "@/lib/customer-intelligence/canonical";
import type { CanonicalCustomerEventType } from "@/lib/customer-intelligence/canonical";
import type { AutomationTriggerType } from "@/lib/retention/types";

export interface ProviderMappingDescriptor {
  provider: CanonicalProvider;
  canonicalEntity: "customer" | "identity" | "product" | "order" | "checkout" | "refund" | "event" | "campaign" | "consent";
  providerEntity: string;
  sourceOfTruth: "provider" | "clientweb" | "consent_ledger";
  notes: string;
}

export interface ProviderEventMappingDescriptor {
  provider: CanonicalProvider;
  sourceEvent: string;
  canonicalEventType: CanonicalCustomerEventType | null;
  retentionTrigger: AutomationTriggerType | null;
  confidence: "verified" | "conditional" | "unverified";
  notes: string;
}

/** Canonical event names are separate from automation triggers; only explicit mappings may start a workflow. */
export const CANONICAL_EVENT_RETENTION_TRIGGERS: Partial<
  Record<CanonicalCustomerEventType, AutomationTriggerType>
> = {
  "message.inbound": "message_received",
  "customer.created": "customer_created",
  "segment.entered": "segment_entered",
  "segment.exited": "segment_exited",
  "order.created": "order_created",
  "order.fulfilled": "order_fulfilled",
  "order.cancelled": "order_cancelled",
  "refund.completed": "refund_completed",
  "checkout.abandoned": "checkout_abandoned",
  "customer.lifecycle_changed": "customer_lifecycle_changed",
};

/** First/repeat purchase and inactivity are derived from canonical history/scheduling, not provider event names. */
export const DERIVED_RETENTION_TRIGGERS = {
  first_purchase: "qualifying order with zero prior qualifying orders",
  repeat_purchase: "qualifying order with at least one prior qualifying order",
  inactivity_elapsed: "server scheduler confirms configured inactivity threshold",
  external_event: "explicit allowlisted and verified event-to-trigger configuration",
  manual: "authorized operator requests a run",
} as const satisfies Partial<Record<AutomationTriggerType, string>>;

/** Declarative mapping guide only; it performs no network or database operations. */
export const PROVIDER_MAPPINGS: readonly ProviderMappingDescriptor[] = [
  { provider: "shopify", canonicalEntity: "customer", providerEntity: "Customer", sourceOfTruth: "provider", notes: "Shopify owns its source customer fields; merge only on verified provider ID or explicitly verified phone/email." },
  { provider: "shopify", canonicalEntity: "order", providerEntity: "Order", sourceOfTruth: "provider", notes: "Preserve currency, lifecycle timestamps, refund state and source snapshots." },
  { provider: "shopify", canonicalEntity: "checkout", providerEntity: "Checkout", sourceOfTruth: "provider", notes: "An open checkout is not abandoned; apply provider eligibility delay and check for conversion." },
  { provider: "shopify", canonicalEntity: "product", providerEntity: "Product + ProductVariant", sourceOfTruth: "provider", notes: "Order item snapshots preserve historic title, SKU, category and currency after catalogue changes." },
  { provider: "klaviyo", canonicalEntity: "customer", providerEntity: "Profile", sourceOfTruth: "provider", notes: "Profile ID is a deterministic identity; keep channel consent separate from profile properties." },
  { provider: "klaviyo", canonicalEntity: "event", providerEntity: "Metric/Event + Reporting aggregates", sourceOfTruth: "provider", notes: "Retain provider event identity and campaign/flow attribution metadata; pin API revision at implementation." },
  { provider: "klaviyo", canonicalEntity: "campaign", providerEntity: "Campaign/Flow report", sourceOfTruth: "provider", notes: "Campaign snapshots are metadata; use reporting endpoints for performance measures." },
  { provider: "klaviyo", canonicalEntity: "consent", providerEntity: "Profile subscription state", sourceOfTruth: "consent_ledger", notes: "Append a channel and purpose specific grant or revocation with source evidence." },
  { provider: "bitespeed", canonicalEntity: "customer", providerEntity: "Unverified vendor entity", sourceOfTruth: "provider", notes: "Mapping and identity guarantees require vendor API documentation and account onboarding." },
  { provider: "bitespeed", canonicalEntity: "event", providerEntity: "Unverified vendor event", sourceOfTruth: "provider", notes: "No public API/webhook contract is assumed." },
  { provider: "whatsapp_cloud_api", canonicalEntity: "event", providerEntity: "Existing ClientWeb Worker message", sourceOfTruth: "clientweb", notes: "Existing Worker and message processing remain authoritative and unchanged." },
];

/**
 * Topic/event normalization candidates. Conditional entries require account-level
 * mapping confirmation; BiteSpeed remains unmapped until its vendor contract exists.
 */
export const PROVIDER_EVENT_MAPPINGS: readonly ProviderEventMappingDescriptor[] = [
  { provider: "shopify", sourceEvent: "CUSTOMERS_CREATE", canonicalEventType: "customer.created", retentionTrigger: "customer_created", confidence: "verified", notes: "Only after webhook HMAC verification and tenant-bound connection lookup." },
  { provider: "shopify", sourceEvent: "CUSTOMERS_UPDATE", canonicalEventType: "customer.updated", retentionTrigger: null, confidence: "verified", notes: "Do not treat profile updates as a new customer." },
  { provider: "shopify", sourceEvent: "ORDERS_CREATE", canonicalEventType: "order.created", retentionTrigger: "order_created", confidence: "verified", notes: "First/repeat purchase requires reconciled qualifying order history." },
  { provider: "shopify", sourceEvent: "ORDERS_PAID", canonicalEventType: "order.paid", retentionTrigger: null, confidence: "verified", notes: "Payment state is not a separate retention trigger in migration 004." },
  { provider: "shopify", sourceEvent: "ORDERS_FULFILLED", canonicalEventType: "order.fulfilled", retentionTrigger: "order_fulfilled", confidence: "verified", notes: "Use provider event time and stable delivery identity." },
  { provider: "shopify", sourceEvent: "ORDERS_CANCELLED", canonicalEventType: "order.cancelled", retentionTrigger: "order_cancelled", confidence: "verified", notes: "Reconcile order state before evaluation." },
  { provider: "shopify", sourceEvent: "REFUNDS_CREATE", canonicalEventType: "refund.completed", retentionTrigger: "refund_completed", confidence: "verified", notes: "Normalize only after matching the source order and currency." },
  { provider: "shopify", sourceEvent: "CHECKOUTS_CREATE", canonicalEventType: "checkout.opened", retentionTrigger: null, confidence: "verified", notes: "An opened checkout is not abandoned." },
  { provider: "shopify", sourceEvent: "CHECKOUTS_UPDATE", canonicalEventType: "checkout.updated", retentionTrigger: null, confidence: "verified", notes: "A delayed eligibility and fresh non-conversion check must create checkout.abandoned internally." },
  { provider: "shopify", sourceEvent: "delayed eligibility + non-conversion reconciliation", canonicalEventType: "checkout.abandoned", retentionTrigger: "checkout_abandoned", confidence: "conditional", notes: "Requires eligible checkout access and a fresh check that no order recovered it." },
  { provider: "klaviyo", sourceEvent: "configured profile-created event", canonicalEventType: "customer.created", retentionTrigger: "customer_created", confidence: "conditional", notes: "Only map when the selected account's payload and event semantics are verified." },
  { provider: "klaviyo", sourceEvent: "configured metric: Placed Order", canonicalEventType: "order.created", retentionTrigger: "order_created", confidence: "conditional", notes: "Metric names and event identity are account-specific; avoid duplicate Shopify and Klaviyo order triggers." },
  { provider: "klaviyo", sourceEvent: "configured subscription grant", canonicalEventType: "consent.granted", retentionTrigger: null, confidence: "conditional", notes: "Append channel- and purpose-specific evidence; never infer from a generic profile property." },
  { provider: "klaviyo", sourceEvent: "configured subscription revocation", canonicalEventType: "consent.revoked", retentionTrigger: null, confidence: "conditional", notes: "Revocation is applied before any next dispatch attempt." },
  { provider: "bitespeed", sourceEvent: "unverified vendor event", canonicalEventType: null, retentionTrigger: null, confidence: "unverified", notes: "No event mapping is enabled until vendor API/webhook, identity and consent contracts are verified." },
  { provider: "whatsapp_cloud_api", sourceEvent: "existing Worker inbound message", canonicalEventType: "message.inbound", retentionTrigger: "message_received", confidence: "verified", notes: "Documents the existing event meaning; does not modify or reroute Worker processing." },
  { provider: "whatsapp_cloud_api", sourceEvent: "existing Worker outbound message", canonicalEventType: "message.outbound", retentionTrigger: null, confidence: "verified", notes: "Outbound history is not an inbound message trigger." },
];
