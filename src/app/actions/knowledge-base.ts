"use server";

import { revalidatePath } from "next/cache";
import { canManageBusinessSettings } from "@/lib/auth/workspace";
import {
  AI_INSTRUCTIONS_MAX_CHARS,
  composeAiInstructions,
  parseAiInstructionsWithKnowledgeBase,
  sanitizeKnowledgeBase,
  type BusinessKnowledgeBaseData,
} from "@/lib/knowledge-base";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export interface UpdateKnowledgeBaseInput {
  clientId: string;
  knowledgeBase: BusinessKnowledgeBaseData;
}

export interface UpdateKnowledgeBaseResult {
  ok: boolean;
  message: string;
  saved?: BusinessKnowledgeBaseData;
}

const MAX_FAQS = 40;
const MAX_PRODUCTS = 40;

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

/**
 * Persists structured business info, products/services, and FAQs into the
 * active workspace's `clients.ai_instructions` without schema changes.
 */
export async function updateKnowledgeBaseAction(
  input: UpdateKnowledgeBaseInput,
): Promise<UpdateKnowledgeBaseResult> {
  if (!isPlainRecord(input)) {
    return { ok: false, message: "Invalid knowledge base request." };
  }

  const rawClientId = input.clientId;
  const rawKb = input.knowledgeBase;

  if (typeof rawClientId !== "string" || !isPlainRecord(rawKb)) {
    return { ok: false, message: "Invalid knowledge base payload." };
  }

  const clientId = rawClientId.trim();
  if (!clientId || clientId.length > 128) {
    return { ok: false, message: "No active business workspace selected." };
  }

  const rawInfo = rawKb.businessInfo;
  const rawFaqs = rawKb.faqs;
  const rawProducts = rawKb.products;

  if (
    !isPlainRecord(rawInfo) ||
    !Array.isArray(rawFaqs) ||
    !Array.isArray(rawProducts)
  ) {
    return { ok: false, message: "Invalid knowledge base structure." };
  }

  if (
    typeof rawInfo.hours !== "string" ||
    typeof rawInfo.location !== "string" ||
    typeof rawInfo.contact !== "string" ||
    typeof rawInfo.policies !== "string"
  ) {
    return { ok: false, message: "Invalid business information fields." };
  }

  if (rawInfo.hours.length > 240) {
    return { ok: false, message: "Operating hours must be 240 characters or fewer." };
  }
  if (rawInfo.location.length > 300) {
    return { ok: false, message: "Location must be 300 characters or fewer." };
  }
  if (rawInfo.contact.length > 240) {
    return { ok: false, message: "Contact details must be 240 characters or fewer." };
  }
  if (rawInfo.policies.length > 2000) {
    return { ok: false, message: "Operating policies must be 2,000 characters or fewer." };
  }

  if (rawFaqs.length > MAX_FAQS) {
    return { ok: false, message: `You can store up to ${MAX_FAQS} FAQs.` };
  }
  if (rawProducts.length > MAX_PRODUCTS) {
    return {
      ok: false,
      message: `You can store up to ${MAX_PRODUCTS} products or services.`,
    };
  }

  for (const item of rawFaqs) {
    if (
      !isPlainRecord(item) ||
      typeof item.id !== "string" ||
      typeof item.question !== "string" ||
      typeof item.answer !== "string"
    ) {
      return { ok: false, message: "Invalid FAQ entry." };
    }
    const q = item.question.trim();
    const a = item.answer.trim();
    if ((q && !a) || (!q && a)) {
      return {
        ok: false,
        message: "Each FAQ must include both a question and an answer.",
      };
    }
    if (q.length > 300 || a.length > 1200) {
      return {
        ok: false,
        message: "FAQ questions must be <= 300 chars and answers <= 1,200 chars.",
      };
    }
  }

  for (const item of rawProducts) {
    if (
      !isPlainRecord(item) ||
      typeof item.id !== "string" ||
      typeof item.name !== "string" ||
      typeof item.price !== "string" ||
      typeof item.description !== "string"
    ) {
      return { ok: false, message: "Invalid product or service entry." };
    }
    const name = item.name.trim();
    const price = item.price.trim();
    const desc = item.description.trim();
    if (!name && (price || desc)) {
      return {
        ok: false,
        message: "Every product or service row must include a name.",
      };
    }
    if (name.length > 160 || price.length > 80 || desc.length > 800) {
      return {
        ok: false,
        message:
          "Product names must be <= 160 chars, price <= 80 chars, and details <= 800 chars.",
      };
    }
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
      "[actions/knowledge-base] Membership lookup failed:",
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
      message: "You are not authorized to modify this business.",
    };
  }

  if (!canManageBusinessSettings(membership.role)) {
    return {
      ok: false,
      message: "Only business owners or admins can update the Knowledge Base.",
    };
  }

  const { data: currentClient, error: readError } = await supabase
    .from("clients")
    .select("ai_instructions")
    .eq("id", clientId)
    .maybeSingle();

  if (readError || !currentClient) {
    if (readError) {
      console.error(
        "[actions/knowledge-base] Failed to read clients.ai_instructions:",
        readError.message,
      );
    }
    return {
      ok: false,
      message: "Unable to load current workspace knowledge. Please try again.",
    };
  }

  const { coreInstructions } = parseAiInstructionsWithKnowledgeBase(
    currentClient.ai_instructions,
  );
  const sanitizedKb = sanitizeKnowledgeBase(
    rawKb as unknown as BusinessKnowledgeBaseData,
  );
  const composed = composeAiInstructions(coreInstructions, sanitizedKb);

  if (composed.exceedsLimit) {
    return {
      ok: false,
      message: `Combined instructions and Knowledge Base (${composed.totalLength.toLocaleString("en-US")} chars) exceed the ${AI_INSTRUCTIONS_MAX_CHARS.toLocaleString("en-US")}-character limit. Trim an entry before saving.`,
    };
  }

  const nextValue = composed.combined.length > 0 ? composed.combined : null;

  const { data: updatedClient, error: updateError } = await supabase
    .from("clients")
    .update({ ai_instructions: nextValue })
    .eq("id", clientId)
    .select("id")
    .maybeSingle();

  if (updateError) {
    console.error(
      "[actions/knowledge-base] Failed to save clients.ai_instructions:",
      updateError.message,
    );
    return {
      ok: false,
      message: "Unable to save Knowledge Base. Please try again.",
    };
  }

  if (!updatedClient) {
    return {
      ok: false,
      message:
        "Unable to save Knowledge Base due to database permission restrictions.",
    };
  }

  revalidatePath("/", "layout");
  revalidatePath("/knowledge-base");
  revalidatePath("/ai-assistant");
  revalidatePath("/overview");

  return {
    ok: true,
    message: "Knowledge Base saved and synced with your AI Assistant.",
    saved: sanitizedKb,
  };
}
