import type { AutomationTriggerType, AutomationWorkflowStatus } from "./types";

export type RetentionTrigger = AutomationTriggerType;

export type RetentionCondition =
  | { kind: "attribute_equals"; path: string; value: string | number | boolean }
  | { kind: "order_count_at_least"; count: number }
  | { kind: "order_value_at_least"; amountMinor: number; currency: string }
  | { kind: "product_purchased"; productId?: string; category?: string }
  | { kind: "segment_membership"; segmentId: string; member: boolean }
  | { kind: "days_since_last_purchase"; minimum: number; maximum?: number }
  | { kind: "interaction_occurred"; eventType: string; withinDays: number }
  | { kind: "consent_granted"; channel: "email" | "sms" | "whatsapp"; purpose: "marketing" | "service" };

export type RetentionAction =
  | { kind: "wait"; delaySeconds: number }
  | { kind: "whatsapp_message"; templateId: string; purpose: "marketing" | "transactional"; approvalRequired: true }
  | { kind: "klaviyo_action"; action: "add_to_list" | "trigger_flow"; purpose: "marketing" | "transactional"; providerCapabilityVerified: boolean }
  | { kind: "update_segment"; segmentId: string; membership: "add" | "remove" }
  | { kind: "internal_notification"; channel: string };

export type WorkflowLifecycle = AutomationWorkflowStatus;

export interface RetentionWorkflowContract {
  clientId: string;
  workflowId: string;
  versionNumber: number;
  trigger: RetentionTrigger;
  conditions: RetentionCondition[];
  actions: RetentionAction[];
  status: WorkflowLifecycle;
  versionApprovalStatus: "pending" | "approved" | "rejected";
  requiresManualApproval: boolean;
  frequencyCap: { maxActions: number; windowSeconds: number };
  quietHours: { timezone: string; start: string; end: string } | null;
}

export interface RetentionExecutionContext {
  clientId: string;
  runId: string;
  workflowId: string;
  workflowVersionNumber: number;
  idempotencyKey: string;
  nextActionAt: string | null;
  attemptCount: number;
  maxAttempts: number;
  leaseExpiresAt: string | null;
  cancelRequestedAt: string | null;
}

/** The worker persists this record only after `evaluateOutboundDispatchSafety` allows it. */
export interface OutboundDispatchRecord {
  clientId: string;
  runId: string;
  workflowVersionId: string;
  workflowVersionApprovalStatus: "approved";
  stepIndex: number;
  customerProfileId: string;
  consentRecordId: string;
  consentPurpose: "marketing" | "service";
  channel: "email" | "sms" | "whatsapp";
  purpose: "marketing" | "transactional";
  provider: "whatsapp_cloud_api" | "klaviyo" | "bitespeed";
  connectionId: string | null;
  idempotencyKey: string;
  providerIdempotencyKey: string | null;
  status: "queued" | "sending" | "sent" | "retryable" | "indeterminate" | "failed" | "cancelled";
}
