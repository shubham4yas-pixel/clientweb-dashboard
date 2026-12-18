import "server-only";

export type DispatchChannel = "email" | "sms" | "whatsapp";
export type DispatchPurpose = "marketing" | "transactional";

export type DispatchSafetyFailure =
  | "tenant_mismatch"
  | "missing_or_stale_consent"
  | "channel_permission_denied"
  | "suppressed"
  | "unsubscribed"
  | "workflow_not_active"
  | "workflow_version_not_approved"
  | "manual_approval_missing"
  | "inside_quiet_hours"
  | "invalid_quiet_hours"
  | "frequency_cap_exceeded"
  | "invalid_frequency_cap"
  | "duplicate_dispatch"
  | "provider_not_ready";

export interface DispatchSafetyInput {
  clientId: string;
  customerProfileId: string;
  channel: DispatchChannel;
  purpose: DispatchPurpose;
  consentEvidence: {
    id: string;
    clientId: string;
    customerProfileId: string;
    channel: DispatchChannel;
    consentPurpose: "marketing" | "service";
    status: "granted" | "revoked";
    isLatestForChannelAndPurpose: boolean;
  } | null;
  channelPermissionAllowed: boolean | null;
  suppressed: boolean | null;
  unsubscribed: boolean | null;
  workflow: {
    clientId: string;
    status: string;
    versionApprovalStatus: "pending" | "approved" | "rejected";
    requiresManualApproval: boolean;
    manualApprovalPresent: boolean;
  };
  quietHours: { timezone: string; start: string; end: string } | null;
  frequencyCap: { maxActions: number; windowSeconds: number; observedActions: number } | null;
  idempotencyKey: string;
  duplicateDispatchExists: boolean;
  provider: {
    id: "whatsapp_cloud_api" | "klaviyo" | "bitespeed";
    clientId: string;
    connectionId: string | null;
    status: string;
    healthStatus: string;
    capabilityStatus: "verified" | "conditional" | "unverified";
    conditionalEligibilityVerified: boolean;
  };
  now?: Date;
}

export interface DispatchSafetyResult {
  allowed: boolean;
  failures: DispatchSafetyFailure[];
}

function parseClock(value: string): number | null {
  const match = /^(?:([01]\d|2[0-3])):([0-5]\d)$/.exec(value);
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

function isWithinQuietHours(
  now: Date,
  quietHours: NonNullable<DispatchSafetyInput["quietHours"]>,
): boolean | null {
  const start = parseClock(quietHours.start);
  const end = parseClock(quietHours.end);
  if (
    start === null || end === null || start === end ||
    typeof quietHours.timezone !== "string" || !quietHours.timezone.trim()
  ) {
    return null;
  }

  try {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: quietHours.timezone,
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(now);
    const hour = Number(parts.find((part) => part.type === "hour")?.value);
    const minute = Number(parts.find((part) => part.type === "minute")?.value);
    if (!Number.isInteger(hour) || !Number.isInteger(minute)) return null;

    const localMinute = hour * 60 + minute;
    return start < end
      ? localMinute >= start && localMinute < end
      : localMinute >= start || localMinute < end;
  } catch {
    return null;
  }
}

/**
 * Pure, server-only pre-dispatch check. Consent evidence and counters must come
 * from tenant-scoped server queries; the unique dispatch-ledger insert remains
 * the final concurrency-safe duplicate guard. This function never sends.
 */
export function evaluateOutboundDispatchSafety(input: DispatchSafetyInput): DispatchSafetyResult {
  const failures: DispatchSafetyFailure[] = [];
  const expectedConsentPurpose = input.purpose === "marketing" ? "marketing" : "service";

  const consent = input.consentEvidence;
  if (
    !consent?.id ||
    !consent.isLatestForChannelAndPurpose ||
    consent.status !== "granted" ||
    consent.clientId !== input.clientId ||
    consent.customerProfileId !== input.customerProfileId ||
    consent.channel !== input.channel ||
    consent.consentPurpose !== expectedConsentPurpose
  ) {
    failures.push("missing_or_stale_consent");
  }

  if (
    !input.clientId ||
    input.workflow.clientId !== input.clientId ||
    input.provider.clientId !== input.clientId ||
    consent?.clientId !== input.clientId ||
    consent?.customerProfileId !== input.customerProfileId
  ) {
    failures.push("tenant_mismatch");
  }

  if (input.channelPermissionAllowed !== true) failures.push("channel_permission_denied");
  if (input.suppressed !== false) failures.push("suppressed");
  if (input.unsubscribed !== false) failures.push("unsubscribed");
  if (input.workflow.status !== "active") failures.push("workflow_not_active");
  if (input.workflow.versionApprovalStatus !== "approved") failures.push("workflow_version_not_approved");
  if (
    typeof input.workflow.requiresManualApproval !== "boolean" ||
    typeof input.workflow.manualApprovalPresent !== "boolean" ||
    (input.workflow.requiresManualApproval && !input.workflow.manualApprovalPresent)
  ) {
    failures.push("manual_approval_missing");
  }

  if (input.quietHours) {
    const now = input.now ?? new Date();
    if (!Number.isFinite(now.getTime())) {
      failures.push("invalid_quiet_hours");
    } else {
      const quiet = isWithinQuietHours(now, input.quietHours);
      if (quiet === null) failures.push("invalid_quiet_hours");
      else if (quiet) failures.push("inside_quiet_hours");
    }
  }

  const cap = input.frequencyCap;
  if (
    !cap ||
    !Number.isSafeInteger(cap.maxActions) || cap.maxActions < 1 ||
    !Number.isSafeInteger(cap.windowSeconds) || cap.windowSeconds < 1 ||
    !Number.isSafeInteger(cap.observedActions) || cap.observedActions < 0
  ) {
    failures.push("invalid_frequency_cap");
  } else if (cap.observedActions >= cap.maxActions) {
    failures.push("frequency_cap_exceeded");
  }

  if (
    typeof input.idempotencyKey !== "string" || !input.idempotencyKey.trim() ||
    input.duplicateDispatchExists !== false
  ) {
    failures.push("duplicate_dispatch");
  }

  const providerReady =
    input.provider.status === "connected" &&
    input.provider.healthStatus === "healthy" &&
    (input.provider.id === "whatsapp_cloud_api" ||
      (typeof input.provider.connectionId === "string" && input.provider.connectionId.trim().length > 0)) &&
    (input.provider.capabilityStatus === "verified" ||
      (input.provider.capabilityStatus === "conditional" && input.provider.conditionalEligibilityVerified));
  if (!providerReady) failures.push("provider_not_ready");

  return { allowed: failures.length === 0, failures };
}
