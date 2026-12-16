"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  ACTIVE_BUSINESS_COOKIE,
  getClearedActiveBusinessCookieOptions,
} from "@/lib/auth/constants";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export interface ActionResult {
  ok: boolean;
  message: string;
}

/**
 * Switches the user's active business workspace after verifying membership in `business_users`.
 */
export async function switchActiveBusinessAction(
  clientId: unknown,
): Promise<ActionResult> {
  if (typeof clientId !== "string") {
    return { ok: false, message: "Invalid business identifier." };
  }

  const trimmedId = clientId.trim();
  if (!trimmedId || trimmedId.length > 128) {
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

  if (membershipError) {
    console.error(
      "[actions/workspace] Membership lookup failed:",
      membershipError.message,
    );
    return {
      ok: false,
      message: "Unable to verify business access. Please try again.",
    };
  }

  if (!membership) {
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
 * Clears the `clientweb_active_business` cookie during login transitions so a
 * prior user's workspace selection cannot persist on a shared browser.
 */
export async function clearActiveBusinessCookieAction(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(
    ACTIVE_BUSINESS_COOKIE,
    "",
    getClearedActiveBusinessCookieOptions(),
  );
}

/**
 * Signs out the current browser session (`scope: "local"`) and clears workspace cookie.
 */
export async function signOutAction(): Promise<void> {
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.auth.signOut({ scope: "local" });
  if (error) {
    console.error("[actions/workspace] Local sign-out warning:", error.message);
  }

  const cookieStore = await cookies();
  cookieStore.set(
    ACTIVE_BUSINESS_COOKIE,
    "",
    getClearedActiveBusinessCookieOptions(),
  );

  redirect("/login");
}
