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
  const clientId = input.clientId.trim();
  const businessName = input.businessName.trim();

  if (!clientId) {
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

  if (membershipError || !membership) {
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
    return {
      ok: false,
      message: `Unable to update business name: ${updateError.message}`,
    };
  }

  if (!updated) {
    return {
      ok: false,
      message:
        "Unable to save business name. Check your Supabase RLS UPDATE policy for clients.",
    };
  }

  revalidatePath("/", "layout");
  revalidatePath("/business-settings");
  revalidatePath("/overview");
  revalidatePath("/account-settings");

  return { ok: true, message: "Business profile updated." };
}
