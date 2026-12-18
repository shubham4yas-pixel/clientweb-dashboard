export const CANONICAL_RETENTION_TRIGGERS = [
  "message_received",
  "customer_created",
  "segment_entered",
  "segment_exited",
  "first_purchase",
  "repeat_purchase",
  "order_created",
  "order_fulfilled",
  "order_cancelled",
  "refund_completed",
  "checkout_abandoned",
  "inactivity_elapsed",
  "customer_lifecycle_changed",
  "external_event",
  "manual",
] as const;

export type AutomationTriggerType = (typeof CANONICAL_RETENTION_TRIGGERS)[number];

export type AutomationWorkflowStatus =
  | "draft"
  | "validating"
  | "pending_approval"
  | "active"
  | "paused"
  | "completed"
  | "failed"
  | "archived";

export type AutomationRunStatus =
  | "queued"
  | "running"
  | "completed"
  | "skipped"
  | "failed"
  | "cancelled";

export const AUTOMATION_WORKFLOW_STATUSES = [
  "draft", "validating", "pending_approval", "active", "paused", "completed", "failed", "archived",
] as const satisfies readonly AutomationWorkflowStatus[];

export const AUTOMATION_RUN_STATUSES = [
  "queued", "running", "completed", "skipped", "failed", "cancelled",
] as const satisfies readonly AutomationRunStatus[];

export interface AutomationTriggerDescriptor {
  type: AutomationTriggerType;
  label: string;
  description: string;
  requiredIntegration:
    | "whatsapp_cloud_api"
    | "shopify"
    | "klaviyo"
    | "core_customer_intelligence";
  readyInPhase1: boolean;
}

export interface AutomationWorkflowTemplate {
  templateId: string;
  name: string;
  description: string;
  triggerType: AutomationTriggerType;
  channel: "whatsapp" | "multi_channel";
  requiresApprovedTemplateOutside24h: boolean;
  requiredProviders: Array<"whatsapp_cloud_api" | "shopify" | "klaviyo">;
  statusLabel: string;
}

export interface AutomationWorkflowDefinition {
  id: string;
  clientId: string;
  name: string;
  description: string | null;
  status: AutomationWorkflowStatus;
  triggerType: AutomationTriggerType;
  cooldownHours: number;
  updatedAt: string;
}

export interface AutomationRunSummary {
  id: string;
  clientId: string;
  workflowId: string;
  workflowName: string;
  status: AutomationRunStatus;
  skipReason: string | null;
  errorSummary: string | null;
  startedAt: string | null;
  completedAt: string | null;
  createdAt: string;
}
