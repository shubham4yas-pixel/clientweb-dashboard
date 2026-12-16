"use server";

import { revalidatePath } from "next/cache";
import { canManageBusinessSettings } from "@/lib/auth/workspace";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export interface UpdateAiAssistantInput {
  clientId: string;
  aiInstructions: string;
  businessType: string;
  responseScope: string;
  fallbackMessage: string;
}

export interface UpdateAiAssistantResult {
  ok: boolean;
  message: string;
  updatedAt?: string;
}

/**
 * Saves AI Assistant configuration across `clients` and `client_settings`
 * for an authenticated member with verified business access.
 */
export async function updateAiAssistantAction(
  input: UpdateAiAssistantInput,
): Promise<UpdateAiAssistantResult> {
  const clientId = input.clientId.trim();
  const aiInstructions = input.aiInstructions.trim();
  const businessType = input.businessType.trim();
  const responseScope = input.responseScope.trim();
  const fallbackMessage = input.fallbackMessage.trim();

  if (!clientId) {
    return { ok: false, message: "No active business workspace selected." };
  }
  if (aiInstructions.length > 10000) {
    return {
      ok: false,
      message: "Business instructions must be 10,000 characters or fewer.",
    };
  }
  if (businessType.length > 120) {
    return {
      ok: false,
      message: "Business type must be 120 characters or fewer.",
    };
  }
  if (responseScope.length > 2000) {
    return {
      ok: false,
      message: "Response scope must be 2,000 characters or fewer.",
    };
  }
  if (fallbackMessage.length > 1500) {
    return {
      ok: false,
      message: "Fallback message must be 1,500 characters or fewer.",
    };
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      ok: false,
      message: "Authentication required. Please sign in again.",
    };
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
      message: "You are not authorized to modify settings for this business.",
    };
  }

  if (!canManageBusinessSettings(membership.role)) {
    return {
      ok: false,
      message: "Only business owners or admins can update AI Assistant settings.",
    };
  }

  const { data: updatedClient, error: clientUpdateError } = await supabase
    .from("clients")
    .update({
      ai_instructions: aiInstructions.length > 0 ? aiInstructions : null,
    })
    .eq("id", clientId)
    .select("id")
    .maybeSingle();

  if (clientUpdateError) {
    return {
      ok: false,
      message: `Failed to update business instructions: ${clientUpdateError.message}`,
    };
  }

  if (!updatedClient) {
    return {
      ok: false,
      message:
        "Unable to update clients record. Check your Supabase RLS UPDATE policy for clients.",
    };
  }

  const nowIso = new Date().toISOString();

  const { data: existingSettings, error: settingsLookupError } = await supabase
    .from("client_settings")
    .select("client_id")
    .eq("client_id", clientId)
    .maybeSingle();

  if (settingsLookupError) {
    return {
      ok: false,
      message: `Failed to check existing client settings: ${settingsLookupError.message}`,
    };
  }

  if (existingSettings) {
    const { data: updatedSettings, error: settingsUpdateError } = await supabase
      .from("client_settings")
      .update({
        business_type: businessType.length > 0 ? businessType : null,
        response_scope: responseScope.length > 0 ? responseScope : null,
        fallback_message: fallbackMessage.length > 0 ? fallbackMessage : null,
        updated_at: nowIso,
      })
      .eq("client_id", clientId)
      .select("updated_at")
      .maybeSingle();

    if (settingsUpdateError) {
      return {
        ok: false,
        message: `Failed to update assistant settings: ${settingsUpdateError.message}`,
      };
    }

    if (!updatedSettings) {
      return {
        ok: false,
        message:
          "Unable to update client_settings record. Check your Supabase RLS UPDATE policy.",
      };
    }

    revalidatePath("/ai-assistant");
    revalidatePath("/overview");
    revalidatePath("/business-settings");

    return {
      ok: true,
      message: "AI Assistant settings saved successfully.",
      updatedAt: updatedSettings.updated_at,
    };
  }

  const { data: insertedSettings, error: settingsInsertError } = await supabase
    .from("client_settings")
    .insert({
      client_id: clientId,
      business_type: businessType.length > 0 ? businessType : null,
      response_scope: responseScope.length > 0 ? responseScope : null,
      fallback_message: fallbackMessage.length > 0 ? fallbackMessage : null,
      updated_at: nowIso,
    })
    .select("updated_at")
    .maybeSingle();

  if (settingsInsertError || !insertedSettings) {
    return {
      ok: false,
      message: `Failed to create assistant settings: ${settingsInsertError?.message ?? "RLS policy prevented insert."}`,
    };
  }

  revalidatePath("/ai-assistant");
  revalidatePath("/overview");
  revalidatePath("/business-settings");

  return {
    ok: true,
    message: "AI Assistant settings created and saved.",
    updatedAt: insertedSettings.updated_at,
  };
}
