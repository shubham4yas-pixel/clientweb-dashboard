import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getSupabaseEnv } from "@/lib/supabase/env";
import type { ClientRecord } from "@/types/database";

export const ACTIVE_BUSINESS_COOKIE = "clientweb_active_business";

export interface AuthenticatedUserSummary {
  id: string;
  email: string | null;
  createdAt: string | null;
  lastSignInAt: string | null;
  emailConfirmedAt: string | null;
}

export interface WorkspaceMembership {
  membershipId: string;
  userId: string;
  clientId: string;
  role: string;
  joinedAt: string;
  client: ClientRecord | null;
}

export interface WorkspaceContext {
  user: AuthenticatedUserSummary;
  memberships: WorkspaceMembership[];
  activeMembership: WorkspaceMembership | null;
  membershipError: string | null;
}

/**
 * Resolves the authenticated Supabase user and all permitted businesses from
 * `business_users`. Never hardcodes a user ID or defaults to `client_id = "default"`.
 */
export async function getWorkspaceContext(): Promise<WorkspaceContext> {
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

  const { data: membershipRows, error: membershipError } = await supabase
    .from("business_users")
    .select("id, user_id, client_id, role, created_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: true });

  if (membershipError) {
    return {
      user: {
        id: user.id,
        email: user.email ?? null,
        createdAt: user.created_at ?? null,
        lastSignInAt: user.last_sign_in_at ?? null,
        emailConfirmedAt: user.email_confirmed_at ?? null,
      },
      memberships: [],
      activeMembership: null,
      membershipError: membershipError.message,
    };
  }

  const rows = membershipRows ?? [];
  const clientIds = Array.from(new Set(rows.map((row) => row.client_id)));
  const clientMap = new Map<string, ClientRecord>();

  if (clientIds.length > 0) {
    const { data: clientRows, error: clientError } = await supabase
      .from("clients")
      .select("id, business_name, whatsapp_phone_number_id, created_at, ai_instructions")
      .in("id", clientIds);

    if (clientError) {
      return {
        user: {
          id: user.id,
          email: user.email ?? null,
          createdAt: user.created_at ?? null,
          lastSignInAt: user.last_sign_in_at ?? null,
          emailConfirmedAt: user.email_confirmed_at ?? null,
        },
        memberships: [],
        activeMembership: null,
        membershipError: clientError.message,
      };
    }

    (clientRows ?? []).forEach((client) => {
      clientMap.set(client.id, client);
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
    user: {
      id: user.id,
      email: user.email ?? null,
      createdAt: user.created_at ?? null,
      lastSignInAt: user.last_sign_in_at ?? null,
      emailConfirmedAt: user.email_confirmed_at ?? null,
    },
    memberships,
    activeMembership,
    membershipError: null,
  };
}

/**
 * Checks whether the current business membership role grants administrative writes.
 */
export function canManageBusinessSettings(role: string | null | undefined): boolean {
  const normalized = (role ?? "").trim().toLowerCase();
  return normalized === "owner" || normalized === "admin";
}
