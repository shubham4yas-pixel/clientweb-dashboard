"use server";

import { revalidatePath } from "next/cache";
import { canManageBusinessSettings } from "@/lib/auth/workspace";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export interface UpdateBusinessNameInput {
  clientId: string;
  businessName: string;
}

export interface UpdateBusinessNameResult {
  ok: boolean;
  message: string;
}

/**
 * Updates `clients.business_name` for an authorized owner/admin member.
 */
export async function updateBusinessNameAction(
  input: UpdateBusinessNameInput,
): Promise<UpdateBusinessNameResult> {
  if (!input || typeof input !== "object") {
    return { ok: false, message: "Invalid request payload." };
  }

  const rawClientId = (input as Partial<UpdateBusinessNameInput>).clientId;
  const rawBusinessName = (input as Partial<UpdateBusinessNameInput>)
    .businessName;

  if (typeof rawClientId !== "string" || typeof rawBusinessName !== "string") {
    return { ok: false, message: "Invalid business profile fields." };
  }

  const clientId = rawClientId.trim();
  const businessName = rawBusinessName.trim();

  if (!clientId || clientId.length > 128) {
    return { ok: false, message: "No active business selected." };
  }
  if (businessName.length < 2 || businessName.length > 120) {
    return {
      ok: false,
      message: "Business name must be between 2 and 120 characters.",
    };
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { ok: false, message: "Authentication required." };
  }

  const { data: membership, error: membershipError } = await supabase
    .from("business_users")
    .select("client_id, role")
    .eq("user_id", user.id)
    .eq("client_id", clientId)
    .maybeSingle();

  if (membershipError) {
    console.error(
      "[actions/business] Membership lookup failed:",
      membershipError.message,
    );
    return {
      ok: false,
      message: "Unable to verify business permissions. Please try again.",
    };
  }

  if (!membership) {
    return {
      ok: false,
      message: "You are not authorized to update this business.",
    };
  }

  if (!canManageBusinessSettings(membership.role)) {
    return {
      ok: false,
      message: "Only business owners or admins can rename the business.",
    };
  }

  const { data: updated, error: updateError } = await supabase
    .from("clients")
    .update({ business_name: businessName })
    .eq("id", clientId)
    .select("id")
    .maybeSingle();

  if (updateError) {
    console.error(
      "[actions/business] Failed to update clients.business_name:",
      updateError.message,
    );
    return {
      ok: false,
      message:
        "Unable to update business name. Please verify your permissions and try again.",
    };
  }

  if (!updated) {
    return {
      ok: false,
      message:
        "Unable to save business name due to database permission restrictions.",
    };
  }

  revalidatePath("/", "layout");
  revalidatePath("/business-settings");
  revalidatePath("/overview");
  revalidatePath("/account-settings");

  return { ok: true, message: "Business profile updated." };
}
