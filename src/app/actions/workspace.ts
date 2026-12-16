"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ACTIVE_BUSINESS_COOKIE } from "@/lib/auth/workspace";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export interface ActionResult {
  ok: boolean;
  message: string;
}

/**
 * Switches the user's active business workspace after verifying membership in `business_users`.
 */
export async function switchActiveBusinessAction(
  clientId: string,
): Promise<ActionResult> {
  const trimmedId = clientId.trim();
  if (!trimmedId) {
    return { ok: false, message: "Invalid business identifier." };
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { ok: false, message: "Your session has expired. Please sign in again." };
  }

  const { data: membership, error: membershipError } = await supabase
    .from("business_users")
    .select("client_id")
    .eq("user_id", user.id)
    .eq("client_id", trimmedId)
    .maybeSingle();

  if (membershipError || !membership) {
    return {
      ok: false,
      message: "You do not have access to the requested business workspace.",
    };
  }

  const cookieStore = await cookies();
  cookieStore.set(ACTIVE_BUSINESS_COOKIE, membership.client_id, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });

  revalidatePath("/", "layout");
  return { ok: true, message: "Workspace switched." };
}

/**
 * Signs out the current Supabase Auth session and clears workspace selection state.
 */
export async function signOutAction(): Promise<void> {
  const supabase = await createServerSupabaseClient();
  await supabase.auth.signOut();

  const cookieStore = await cookies();
  cookieStore.delete(ACTIVE_BUSINESS_COOKIE);

  redirect("/login");
}
