"use server";

import { revalidatePath } from "next/cache";
import { canManageBusinessSettings } from "@/lib/auth/workspace";
import {
  AI_INSTRUCTIONS_MAX_CHARS,
  composeAiInstructions,
  parseAiInstructionsWithKnowledgeBase,
} from "@/lib/knowledge-base";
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

function revalidateAssistantRoutes() {
  revalidatePath("/", "layout");
  revalidatePath("/ai-assistant");
  revalidatePath("/knowledge-base");
  revalidatePath("/overview");
  revalidatePath("/business-settings");
}

/**
 * Saves AI Assistant configuration across `clients` and `client_settings`
 * for an authenticated member with verified business access.
 */
export async function updateAiAssistantAction(
  input: UpdateAiAssistantInput,
): Promise<UpdateAiAssistantResult> {
  if (!input || typeof input !== "object") {
    return { ok: false, message: "Invalid request payload." };
  }

  const candidate = input as Partial<UpdateAiAssistantInput>;
  if (
    typeof candidate.clientId !== "string" ||
    typeof candidate.aiInstructions !== "string" ||
    typeof candidate.businessType !== "string" ||
    typeof candidate.responseScope !== "string" ||
    typeof candidate.fallbackMessage !== "string"
  ) {
    return {
      ok: false,
      message: "Invalid AI Assistant settings payload.",
    };
  }

  const clientId = candidate.clientId.trim();
  const aiInstructions = candidate.aiInstructions.trim();
  const businessType = candidate.businessType.trim();
  const responseScope = candidate.responseScope.trim();
  const fallbackMessage = candidate.fallbackMessage.trim();

  if (!clientId || clientId.length > 128) {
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

  if (membershipError) {
    console.error(
      "[actions/assistant] Membership lookup failed:",
      membershipError.message,
    );
    return {
      ok: false,
      message: "Unable to verify workspace permissions. Please try again.",
    };
  }

  if (!membership) {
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

  // Snapshot current instructions so we can safely roll back if client_settings fails.
  const { data: previousClient, error: previousClientError } = await supabase
    .from("clients")
    .select("ai_instructions")
    .eq("id", clientId)
    .maybeSingle();

  if (previousClientError || !previousClient) {
    if (previousClientError) {
      console.error(
        "[actions/assistant] Failed to read current client state:",
        previousClientError.message,
      );
    }
    return {
      ok: false,
      message: "Unable to load current business record. Please try again.",
    };
  }

  const { knowledgeBase: existingKnowledgeBase } =
    parseAiInstructionsWithKnowledgeBase(previousClient.ai_instructions);
  const composed = composeAiInstructions(
    aiInstructions,
    existingKnowledgeBase,
  );

  if (composed.exceedsLimit) {
    return {
      ok: false,
      message: `Combined instructions and Knowledge Base (${composed.totalLength.toLocaleString("en-US")} chars) exceed the ${AI_INSTRUCTIONS_MAX_CHARS.toLocaleString("en-US")}-character limit. Please shorten your instructions or Knowledge Base entries.`,
    };
  }

  const nextInstructions =
    composed.combined.length > 0 ? composed.combined : null;

  const { data: updatedClient, error: clientUpdateError } = await supabase
    .from("clients")
    .update({ ai_instructions: nextInstructions })
    .eq("id", clientId)
    .select("id")
    .maybeSingle();

  if (clientUpdateError) {
    console.error(
      "[actions/assistant] Failed to update clients.ai_instructions:",
      clientUpdateError.message,
    );
    return {
      ok: false,
      message:
        "Unable to update business instructions. Please verify permissions and try again.",
    };
  }

  if (!updatedClient) {
    return {
      ok: false,
      message:
        "Unable to update business instructions due to database permission restrictions.",
    };
  }

  const rollbackClientInstructions = async (): Promise<boolean> => {
    const { data: reverted, error: rollbackError } = await supabase
      .from("clients")
      .update({ ai_instructions: previousClient.ai_instructions })
      .eq("id", clientId)
      .select("id")
      .maybeSingle();

    if (rollbackError || !reverted) {
      console.error(
        "[actions/assistant] Compensating rollback of clients.ai_instructions failed:",
        rollbackError?.message ?? "No row updated",
      );
      return false;
    }
    return true;
  };

  const nowIso = new Date().toISOString();

  const { data: existingSettings, error: settingsLookupError } = await supabase
    .from("client_settings")
    .select("client_id")
    .eq("client_id", clientId)
    .maybeSingle();

  if (settingsLookupError) {
    console.error(
      "[actions/assistant] Failed to check client_settings:",
      settingsLookupError.message,
    );
    const rolledBack = await rollbackClientInstructions();
    revalidateAssistantRoutes();
    return {
      ok: false,
      message: rolledBack
        ? "Unable to save AI Assistant settings. No changes were applied."
        : "Assistant settings failed to save and could not be rolled back. Please refresh and review your settings.",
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

    if (settingsUpdateError || !updatedSettings) {
      if (settingsUpdateError) {
        console.error(
          "[actions/assistant] Failed to update client_settings:",
          settingsUpdateError.message,
        );
      }
      const rolledBack = await rollbackClientInstructions();
      revalidateAssistantRoutes();
      return {
        ok: false,
        message: rolledBack
          ? "Unable to update AI Assistant settings. No changes were applied."
          : "Settings update partially failed and could not be rolled back. Please refresh and review your instructions.",
      };
    }

    revalidateAssistantRoutes();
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
    if (settingsInsertError) {
      console.error(
        "[actions/assistant] Failed to insert client_settings:",
        settingsInsertError.message,
      );
    }
    const rolledBack = await rollbackClientInstructions();
    revalidateAssistantRoutes();
    return {
      ok: false,
      message: rolledBack
        ? "Unable to create AI Assistant settings. No changes were applied."
        : "Settings creation partially failed and could not be rolled back. Please refresh and review your instructions.",
    };
  }

  revalidateAssistantRoutes();
  return {
    ok: true,
    message: "AI Assistant settings created and saved.",
    updatedAt: insertedSettings.updated_at,
  };
}
