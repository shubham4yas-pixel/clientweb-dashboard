import { connection } from "next/server";
import { getWorkspaceContext } from "@/lib/auth/workspace";
import { isAuthorizedPlatformLeadAdmin } from "@/lib/server/platform-admin";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { DemoLeadRecord } from "@/types/database";

export interface LeadsPageData {
  authorized: boolean;
  leads: DemoLeadRecord[];
  error: string | null;
}

export async function loadPlatformLeads(params: {
  userId: string | null | undefined;
  rawAllowlist?: string;
  queryLeads: () => Promise<{ data: DemoLeadRecord[] | null; error: { message: string } | null }>;
}): Promise<LeadsPageData> {
  if (!isAuthorizedPlatformLeadAdmin(params.userId, params.rawAllowlist)) {
    return {
      authorized: false,
      leads: [],
      error:
        "Access restricted. This area is limited to explicitly authorized platform administrators.",
    };
  }

  const { data, error } = await params.queryLeads();

  if (error) {
    console.error("[data/leads] Failed to fetch demo_leads:", error.message);
    return {
      authorized: true,
      leads: [],
      error:
        "Unable to load demo leads right now. Confirm the demo_leads migration has been applied.",
    };
  }

  return {
    authorized: true,
    leads: (data ?? []) as DemoLeadRecord[],
    error: null,
  };
}

/**
 * Fetches demo request leads for explicitly authorized platform administrators
 * using the request-scoped Supabase SSR client so PostgreSQL RLS (`is_platform_lead_admin()`)
 * enforces database-level isolation as well.
 */
export async function getLeadsData(): Promise<LeadsPageData> {
  await connection();
  const workspace = await getWorkspaceContext();

  return loadPlatformLeads({
    userId: workspace.user.id,
    queryLeads: async () => {
      const supabase = await createServerSupabaseClient();
      const { data, error } = await supabase
        .from("demo_leads")
        .select(
          "id, reference_id, name, business_name, work_email, whatsapp_number, business_type, automation_goal, notification_status, notification_attempts, notification_error, notification_sent_at, email_provider_id, lead_status, created_at, updated_at",
        )
        .order("created_at", { ascending: false })
        .limit(200);

      return {
        data: (data as DemoLeadRecord[] | null) ?? null,
        error: error ? { message: error.message } : null,
      };
    },
  });
}
