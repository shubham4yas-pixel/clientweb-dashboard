import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { resolveUserDisplayName } from "@/lib/formatters";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { ACTIVE_BUSINESS_COOKIE } from "./constants";

export { ACTIVE_BUSINESS_COOKIE };

export interface AuthenticatedUserSummary {
  id: string;
  email: string | null;
  displayName: string;
  createdAt: string | null;
  lastSignInAt: string | null;
  emailConfirmedAt: string | null;
}

/**
 * Minimal business metadata exposed through the RSC layout boundary.
 * Raw `ai_instructions` text is deliberately omitted from shell props.
 */
export interface WorkspaceClientSummary {
  id: string;
  business_name: string | null;
  whatsapp_phone_number_id: string | null;
  created_at: string;
  hasAiInstructions: boolean;
}

export interface WorkspaceMembership {
  membershipId: string;
  userId: string;
  clientId: string;
  role: string;
  joinedAt: string;
  client: WorkspaceClientSummary | null;
}

export interface WorkspaceContext {
  user: AuthenticatedUserSummary;
  memberships: WorkspaceMembership[];
  activeMembership: WorkspaceMembership | null;
  membershipError: string | null;
}

/**
 * Resolves the authenticated Supabase user and all permitted businesses from
 * `business_users`, memoized per server request with React cache().
 * Never hardcodes a user ID or defaults to `client_id = "default"`.
 */
export const getWorkspaceContext = cache(async (): Promise<WorkspaceContext> => {
  await connection();

  const { isConfigured } = getSupabaseEnv();
  if (!isConfigured) {
    redirect("/login");
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect("/login");
  }

  const userSummary: AuthenticatedUserSummary = {
    id: user.id,
    email: user.email ?? null,
    displayName: resolveUserDisplayName(user.user_metadata, user.email),
    createdAt: user.created_at ?? null,
    lastSignInAt: user.last_sign_in_at ?? null,
    emailConfirmedAt: user.email_confirmed_at ?? null,
  };

  const { data: membershipRows, error: membershipError } = await supabase
    .from("business_users")
    .select("id, user_id, client_id, role, created_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: true });

  if (membershipError) {
    console.error(
      "[workspace] Failed to resolve business_users:",
      membershipError.message,
    );
    return {
      user: userSummary,
      memberships: [],
      activeMembership: null,
      membershipError:
        "Unable to load authorized business memberships. Please try again.",
    };
  }

  const rows = membershipRows ?? [];
  const clientIds = Array.from(new Set(rows.map((row) => row.client_id)));
  const clientMap = new Map<string, WorkspaceClientSummary>();

  if (clientIds.length > 0) {
    const { data: clientRows, error: clientError } = await supabase
      .from("clients")
      .select(
        "id, business_name, whatsapp_phone_number_id, created_at, ai_instructions",
      )
      .in("id", clientIds);

    if (clientError) {
      console.error(
        "[workspace] Failed to fetch authorized clients:",
        clientError.message,
      );
      return {
        user: userSummary,
        memberships: [],
        activeMembership: null,
        membershipError:
          "Unable to load workspace details. Please try again.",
      };
    }

    (clientRows ?? []).forEach((client) => {
      clientMap.set(client.id, {
        id: client.id,
        business_name: client.business_name,
        whatsapp_phone_number_id: client.whatsapp_phone_number_id,
        created_at: client.created_at,
        hasAiInstructions: Boolean(client.ai_instructions?.trim()),
      });
    });
  }

  const memberships: WorkspaceMembership[] = rows.map((row) => ({
    membershipId: row.id,
    userId: row.user_id,
    clientId: row.client_id,
    role: row.role,
    joinedAt: row.created_at,
    client: clientMap.get(row.client_id) ?? null,
  }));

  const cookieStore = await cookies();
  const preferredClientId = cookieStore.get(ACTIVE_BUSINESS_COOKIE)?.value;

  const activeMembership =
    memberships.find((m) => m.clientId === preferredClientId) ??
    memberships[0] ??
    null;

  return {
    user: userSummary,
    memberships,
    activeMembership,
    membershipError: null,
  };
});

/**
 * Checks whether the current business membership role grants administrative writes.
 */
export function canManageBusinessSettings(role: string | null | undefined): boolean {
  const normalized = (role ?? "").trim().toLowerCase();
  return normalized === "owner" || normalized === "admin";
}
