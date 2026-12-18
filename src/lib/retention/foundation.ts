import type {
  AutomationTriggerDescriptor,
  AutomationWorkflowTemplate,
} from "./types";

/**
 * Trigger catalog supported by the target Retention Automation Engine.
 * Clearly marks which event sources exist in Phase 1 vs. Phase 2+ integrations.
 */
export const AUTOMATION_TRIGGER_CATALOG: readonly AutomationTriggerDescriptor[] =
  [
    {
      type: "message_received",
      label: "Inbound WhatsApp Message",
      description:
        "Evaluates rules whenever a customer sends an inbound WhatsApp message (handled today by the live AI assistant).",
      requiredIntegration: "whatsapp_cloud_api",
      readyInPhase1: true,
    },
    {
      type: "customer_created",
      label: "Customer Created",
      description: "Fires when a tenant-scoped canonical customer profile is first created.",
      requiredIntegration: "core_customer_intelligence",
      readyInPhase1: false,
    },
    {
      type: "segment_entered",
      label: "Customer Enters Segment",
      description:
        "Fires when a customer profile matches a target retention segment such as Inactive (>30 Days) or Repeat Engaged.",
      requiredIntegration: "core_customer_intelligence",
      readyInPhase1: false,
    },
    {
      type: "segment_exited",
      label: "Customer Exits Segment",
      description: "Fires when a customer no longer matches a tenant-scoped segment definition.",
      requiredIntegration: "core_customer_intelligence",
      readyInPhase1: false,
    },
    {
      type: "inactivity_elapsed",
      label: "Inactivity Window Elapsed",
      description:
        "Schedules a re-engagement check after a configurable number of days without customer activity.",
      requiredIntegration: "core_customer_intelligence",
      readyInPhase1: false,
    },
    {
      type: "order_created",
      label: "Commerce Order Placed",
      description:
        "Triggers post-purchase confirmation, care instructions, or review follow-up when a Shopify order is created.",
      requiredIntegration: "shopify",
      readyInPhase1: false,
    },
    {
      type: "first_purchase",
      label: "First Purchase",
      description: "Fires after canonical order history confirms a customer's first valid purchase.",
      requiredIntegration: "shopify",
      readyInPhase1: false,
    },
    {
      type: "repeat_purchase",
      label: "Repeat Purchase",
      description: "Fires after a valid purchase when a prior qualifying purchase exists.",
      requiredIntegration: "shopify",
      readyInPhase1: false,
    },
    {
      type: "order_fulfilled",
      label: "Order Fulfilled",
      description: "Fires on a verified provider order fulfillment event.",
      requiredIntegration: "shopify",
      readyInPhase1: false,
    },
    {
      type: "order_cancelled",
      label: "Order Cancelled",
      description: "Fires on a verified provider order cancellation event.",
      requiredIntegration: "shopify",
      readyInPhase1: false,
    },
    {
      type: "refund_completed",
      label: "Refund Completed",
      description: "Fires after a refund record has been reconciled with its source order.",
      requiredIntegration: "shopify",
      readyInPhase1: false,
    },
    {
      type: "customer_lifecycle_changed",
      label: "Customer Lifecycle Changed",
      description: "Fires when an explicit, versioned lifecycle rule changes a customer state.",
      requiredIntegration: "core_customer_intelligence",
      readyInPhase1: false,
    },
    {
      type: "manual",
      label: "Manual Run",
      description: "A trusted workspace operator requests a run of an approved active workflow.",
      requiredIntegration: "core_customer_intelligence",
      readyInPhase1: false,
    },
    {
      type: "external_event",
      label: "External Provider Event",
      description: "Fires on an allowlisted, verified and tenant-bound normalized provider event.",
      requiredIntegration: "core_customer_intelligence",
      readyInPhase1: false,
    },
    {
      type: "checkout_abandoned",
      label: "Checkout Abandoned",
      description:
        "Triggers compliant cart recovery nudges when a commerce checkout expires without completion.",
      requiredIntegration: "shopify",
      readyInPhase1: false,
    },
  ];

export const RETENTION_WORKFLOW_TEMPLATES: readonly AutomationWorkflowTemplate[] =
  [
    {
      templateId: "tpl_winback_30d",
      name: "30-Day Customer Re-Engagement",
      description:
        "Reach out with an approved WhatsApp template when previously engaged customers go quiet for 30 days.",
      triggerType: "inactivity_elapsed",
      channel: "whatsapp",
      requiresApprovedTemplateOutside24h: true,
      requiredProviders: ["whatsapp_cloud_api"],
      statusLabel: "Requires Migration 004 + Template",
    },
    {
      templateId: "tpl_post_purchase_care",
      name: "Post-Purchase Order Follow-Up",
      description:
        "Send delivery expectations and FAQ guidance automatically after a Shopify order is placed.",
      triggerType: "order_created",
      channel: "whatsapp",
      requiresApprovedTemplateOutside24h: true,
      requiredProviders: ["shopify", "whatsapp_cloud_api"],
      statusLabel: "Requires Shopify Adapter",
    },
    {
      templateId: "tpl_abandoned_checkout",
      name: "Abandoned Checkout Recovery",
      description:
        "Follow up on incomplete Shopify checkouts while honoring cooldown limits and customer preferences.",
      triggerType: "checkout_abandoned",
      channel: "multi_channel",
      requiresApprovedTemplateOutside24h: true,
      requiredProviders: ["shopify", "whatsapp_cloud_api"],
      statusLabel: "Requires Shopify Adapter",
    },
  ];
