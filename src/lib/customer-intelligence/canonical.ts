/** Tenant-scoped normalized records shared by integrations, automation and analytics. */
export type CanonicalProvider =
  | "shopify"
  | "klaviyo"
  | "bitespeed"
  | "whatsapp_cloud_api"
  | "manual";

/** Stable event names stored in `customer_events`; the live WhatsApp history names are retained. */
export const CANONICAL_CUSTOMER_EVENT_TYPES = [
  "message.inbound",
  "message.outbound",
  "customer.created",
  "customer.updated",
  "customer.identified",
  "customer.preference_updated",
  "order.created",
  "order.paid",
  "order.fulfilled",
  "order.cancelled",
  "refund.completed",
  "product.created",
  "product.updated",
  "product.deleted",
  "checkout.opened",
  "checkout.updated",
  "checkout.abandoned",
  "checkout.recovered",
  "marketing.delivered",
  "marketing.clicked",
  "marketing.converted",
  "consent.granted",
  "consent.revoked",
  "segment.entered",
  "segment.exited",
  "customer.lifecycle_changed",
  "automation.completed",
] as const;

export type CanonicalCustomerEventType = (typeof CANONICAL_CUSTOMER_EVENT_TYPES)[number];

export interface CanonicalCustomer {
  id: string;
  clientId: string;
  identities: Array<{
    provider: CanonicalProvider;
    identityType: string;
    normalizedValue: string;
    verified: boolean;
  }>;
}

export interface CanonicalCommerceOrder {
  id: string;
  clientId: string;
  provider: CanonicalProvider;
  externalOrderId: string;
  customerProfileId: string | null;
  placedAt: string;
  currency: string;
  totalMinor: number;
  items: Array<{
    externalLineItemId: string;
    productId: string | null;
    title: string;
    quantity: number;
    unitPriceMinor: number;
    totalPriceMinor: number;
    currency: string;
  }>;
}

export interface CanonicalEvent {
  clientId: string;
  provider: CanonicalProvider;
  channel: string;
  eventType: CanonicalCustomerEventType;
  idempotencyKey: string;
  externalEventId: string | null;
  customerProfileId: string | null;
  occurredAt: string;
  properties: Record<string, unknown>;
}

export interface ConsentEvidence {
  clientId: string;
  customerProfileId: string;
  provider: CanonicalProvider;
  channel: "email" | "sms" | "whatsapp";
  purpose: "marketing" | "service";
  status: "granted" | "revoked";
  capturedAt: string;
  sourceEventId: string | null;
  evidence: Record<string, unknown>;
}

export function assertSameTenant(clientIds: readonly string[]): void {
  if (clientIds.length === 0 || clientIds.some((id) => !id || id !== clientIds[0])) {
    throw new Error("Canonical relationship crosses or omits client_id");
  }
}
