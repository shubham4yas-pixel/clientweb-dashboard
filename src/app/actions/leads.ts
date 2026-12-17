"use server";

import { revalidatePath } from "next/cache";
import {
  logLeadNotificationFailure,
  sendLeadNotificationEmail,
  type LeadEmailPayload,
  type LeadNotificationResult,
} from "@/lib/server/lead-notifications";
import { isAuthorizedPlatformLeadAdmin } from "@/lib/server/platform-admin";
import { getSupabaseAdminClient } from "@/lib/server/supabase-admin";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { DemoLeadRecord, DemoLeadStatus } from "@/types/database";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const VALID_LEAD_STATUSES: ReadonlySet<DemoLeadStatus> = new Set([
  "new",
  "contacted",
  "archived",
]);

export interface LeadActionResult {
  ok: boolean;
  message: string;
  lead?: DemoLeadRecord;
}

export interface LeadActionStore {
  getAuthenticatedUserId: () => Promise<string | null>;
  updateLeadStatusRls: (
    leadId: string,
    leadStatus: DemoLeadStatus,
  ) => Promise<{ data: DemoLeadRecord | null; error: string | null }>;
  getLeadRls: (
    leadId: string,
  ) => Promise<{ data: DemoLeadRecord | null; error: string | null }>;
  updateLeadNotificationAdmin: (
    leadId: string,
    patch: {
      notification_status: DemoLeadRecord["notification_status"];
      notification_attempts: number;
      notification_error: string | null;
      notification_sent_at: string | null;
      email_provider_id: string | null;
    },
  ) => Promise<{ data: DemoLeadRecord | null; error: string | null }>;
  sendEmail: (payload: LeadEmailPayload) => Promise<LeadNotificationResult>;
}

async function verifyPlatformAdmin(
  getUserId: () => Promise<string | null>,
  rawAllowlist?: string,
): Promise<{ ok: true; userId: string } | { ok: false; message: string }> {
  const userId = await getUserId();
  if (!userId) {
    return { ok: false, message: "Authentication required." };
  }

  if (!isAuthorizedPlatformLeadAdmin(userId, rawAllowlist)) {
    return {
      ok: false,
      message:
        "Access denied. Only explicitly authorized platform administrators can manage demo leads.",
    };
  }

  return { ok: true, userId };
}

export async function performUpdateLeadStatus(
  input: { leadId: string; leadStatus: DemoLeadStatus },
  deps: Pick<LeadActionStore, "getAuthenticatedUserId" | "updateLeadStatusRls">,
  rawAllowlist?: string,
): Promise<LeadActionResult> {
  const leadId = typeof input?.leadId === "string" ? input.leadId.trim() : "";
  const leadStatus = input?.leadStatus;

  if (!UUID_REGEX.test(leadId)) {
    return { ok: false, message: "Invalid lead identifier." };
  }
  if (!VALID_LEAD_STATUSES.has(leadStatus)) {
    return { ok: false, message: "Invalid lead status." };
  }

  const auth = await verifyPlatformAdmin(
    deps.getAuthenticatedUserId,
    rawAllowlist,
  );
  if (!auth.ok) {
    return { ok: false, message: auth.message };
  }

  const { data, error } = await deps.updateLeadStatusRls(leadId, leadStatus);
  if (error || !data) {
    return {
      ok: false,
      message: "Unable to update lead status right now.",
    };
  }

  return {
    ok: true,
    message: "Lead status updated.",
    lead: data,
  };
}

export async function performRetryLeadNotification(
  input: { leadId: string },
  deps: Pick<
    LeadActionStore,
    | "getAuthenticatedUserId"
    | "getLeadRls"
    | "updateLeadNotificationAdmin"
    | "sendEmail"
  >,
  rawAllowlist?: string,
): Promise<LeadActionResult> {
  const leadId = typeof input?.leadId === "string" ? input.leadId.trim() : "";
  if (!UUID_REGEX.test(leadId)) {
    return { ok: false, message: "Invalid lead identifier." };
  }

  const auth = await verifyPlatformAdmin(
    deps.getAuthenticatedUserId,
    rawAllowlist,
  );
  if (!auth.ok) {
    return { ok: false, message: auth.message };
  }

  // Enforce PostgreSQL RLS read check (`is_platform_lead_admin()`) BEFORE
  // touching server email credentials or the service_role admin client.
  const { data: leadRow, error: readError } = await deps.getLeadRls(leadId);
  if (readError || !leadRow) {
    return {
      ok: false,
      message: "Lead record not found or not accessible.",
    };
  }

  const emailResult = await deps.sendEmail({
    referenceId: leadRow.reference_id,
    name: leadRow.name,
    businessName: leadRow.business_name,
    workEmail: leadRow.work_email,
    whatsappNumber: leadRow.whatsapp_number,
    businessType: leadRow.business_type,
    automationGoal: leadRow.automation_goal,
    submittedAtIso: leadRow.created_at,
  });

  const nextAttempts = (leadRow.notification_attempts || 0) + 1;
  const { data: updatedRow, error: updateError } =
    await deps.updateLeadNotificationAdmin(leadRow.id, {
      notification_status: emailResult.status,
      notification_attempts: nextAttempts,
      notification_error: emailResult.errorMessage,
      notification_sent_at:
        emailResult.status === "sent"
          ? new Date().toISOString()
          : leadRow.notification_sent_at,
      email_provider_id:
        emailResult.providerId ?? leadRow.email_provider_id,
    });

  if (updateError) {
    return {
      ok: false,
      message: "Notification attempt completed, but status update failed.",
    };
  }

  if (emailResult.status !== "sent") {
    logLeadNotificationFailure(
      "manual-retry",
      leadRow.reference_id,
      emailResult,
    );
    return {
      ok: false,
      message:
        emailResult.errorMessage ||
        "Email notification did not succeed. Lead record remains safely stored.",
      lead: updatedRow ?? undefined,
    };
  }

  return {
    ok: true,
    message: "Notification email delivered.",
    lead: updatedRow ?? undefined,
  };
}

function createSupabaseLeadStore(): LeadActionStore {
  return {
    async getAuthenticatedUserId() {
      const supabase = await createServerSupabaseClient();
      const {
        data: { user },
        error,
      } = await supabase.auth.getUser();
      if (error || !user) return null;
      return user.id;
    },
    async updateLeadStatusRls(leadId, leadStatus) {
      const supabase = await createServerSupabaseClient();
      const { data, error } = await supabase
        .from("demo_leads")
        .update({
          lead_status: leadStatus,
          updated_at: new Date().toISOString(),
        })
        .eq("id", leadId)
        .select("*")
        .single();

      if (error || !data) {
        console.error(
          "[actions/leads] Failed to update lead status:",
          error?.message,
        );
        return { data: null, error: error?.message ?? "Update failed" };
      }

      return { data: data as DemoLeadRecord, error: null };
    },
    async getLeadRls(leadId) {
      const supabase = await createServerSupabaseClient();
      const { data, error } = await supabase
        .from("demo_leads")
        .select("*")
        .eq("id", leadId)
        .maybeSingle();

      if (error || !data) {
        return {
          data: null,
          error: error?.message ?? "Not found",
        };
      }

      return { data: data as DemoLeadRecord, error: null };
    },
    async updateLeadNotificationAdmin(leadId, patch) {
      const admin = getSupabaseAdminClient();
      if (!admin) {
        return {
          data: null,
          error:
            "Server admin configuration is required to update email delivery state.",
        };
      }

      const { data, error } = await admin
        .from("demo_leads")
        .update({
          ...patch,
          updated_at: new Date().toISOString(),
        })
        .eq("id", leadId)
        .select("*")
        .single();

      if (error || !data) {
        console.error(
          "[actions/leads] Failed to record retry status:",
          error?.message,
        );
        return { data: null, error: error?.message ?? "Admin update failed" };
      }

      return { data: data as DemoLeadRecord, error: null };
    },
    sendEmail: sendLeadNotificationEmail,
  };
}

export async function updateLeadStatusAction(input: {
  leadId: string;
  leadStatus: DemoLeadStatus;
}): Promise<LeadActionResult> {
  const result = await performUpdateLeadStatus(input, createSupabaseLeadStore());
  if (result.ok) {
    revalidatePath("/leads");
  }
  return result;
}

export async function retryLeadNotificationAction(input: {
  leadId: string;
}): Promise<LeadActionResult> {
  const result = await performRetryLeadNotification(
    input,
    createSupabaseLeadStore(),
  );
  if (result.lead || result.ok) {
    revalidatePath("/leads");
  }
  return result;
}
