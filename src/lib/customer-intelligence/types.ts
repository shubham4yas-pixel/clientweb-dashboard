export type CustomerChannelType =
  | "whatsapp"
  | "shopify"
  | "klaviyo"
  | "bitespeed"
  | "email"
  | "web";

export type CustomerIdentityType =
  | "whatsapp_wa_id"
  | "phone_e164"
  | "email"
  | "shopify_customer_id"
  | "klaviyo_profile_id"
  | "bitespeed_contact_id"
  | "external_id";

export interface CustomerIdentityLink {
  id: string;
  clientId: string;
  customerProfileId: string;
  identityType: CustomerIdentityType;
  normalizedValue: string;
  rawValue: string;
  provider: CustomerChannelType;
  verified: boolean;
  confidence: "deterministic" | "inferred";
  firstSeenAt: string;
  lastSeenAt: string;
}

export interface CustomerContactInfo {
  displayName: string | null;
  firstName: string | null;
  lastName: string | null;
  primaryPhoneE164: string | null;
  whatsappWaId: string | null;
  primaryEmail: string | null;
  locale: string | null;
  timezone: string | null;
}

export interface CustomerConversationRef {
  channel: CustomerChannelType;
  threadKey: string;
  messageCount: number;
  inboundCount: number;
  outboundCount: number;
  lastMessageAt: string | null;
  lastMessagePreview: string | null;
  lastRole: "user" | "assistant" | "system" | null;
}

export interface UnifiedCustomerEvent {
  id: string;
  clientId: string;
  customerProfileId: string;
  channel: CustomerChannelType;
  provider: string;
  eventType:
    | "message.inbound"
    | "message.outbound"
    | "memory.updated"
    | "order.created"
    | "automation.triggered";
  title: string;
  description: string | null;
  occurredAt: string;
  sourceRecordId: string | null;
}

export interface PurchaseOrderSummary {
  orderId: string;
  orderNumber: string | null;
  provider: string;
  totalAmountCents: number;
  currency: string;
  financialStatus: string | null;
  placedAt: string;
}

export interface CustomerPurchaseSummary {
  hasVerifiedCommerceSource: boolean;
  orderCount: number;
  lifetimeValueCents: number | null;
  currency: string | null;
  lastOrderAt: string | null;
  recentOrders: PurchaseOrderSummary[];
}

export interface CustomerSegmentTag {
  id: string;
  slug: string;
  name: string;
  description: string;
  source: "system_derived" | "rule_based" | "provider_synced";
  matchedAt: string;
}

export interface CustomerEngagementMetrics {
  totalInteractions: number;
  inboundCount: number;
  outboundCount: number;
  firstInteractionAt: string | null;
  lastInteractionAt: string | null;
  recencyDays: number | null;
  responsePreference: "concise" | "detailed" | null;
}

export interface UnifiedCustomerProfile {
  profileId: string;
  clientId: string;
  contact: CustomerContactInfo;
  identities: CustomerIdentityLink[];
  channels: CustomerChannelType[];
  conversations: CustomerConversationRef[];
  preferences: string[];
  memorySummary: string | null;
  rawMemoryText: string | null;
  metadataEntries: Array<{ key: string; value: string }>;
  events: UnifiedCustomerEvent[];
  purchaseHistory: CustomerPurchaseSummary | null;
  segments: CustomerSegmentTag[];
  engagement: CustomerEngagementMetrics;
  memoryUpdatedAt: string | null;
}

export interface CustomerSegmentSummary {
  slug: string;
  name: string;
  description: string;
  memberCount: number;
  source: "system_derived" | "rule_based";
}
