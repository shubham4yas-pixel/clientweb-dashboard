import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseEnv } from "@/lib/supabase/env";
import type { Database } from "@/types/database";

/**
 * Creates a server-only Supabase admin client using `SUPABASE_SERVICE_ROLE_KEY`.
 * Strictly restricted to server contexts (API route handlers & authorized admin
 * server actions) where elevated privileges are required and RLS must not be
 * weakened for public `anon` callers.
 */
export function getSupabaseAdminClient(): SupabaseClient<Database> | null {
  if (typeof window !== "undefined") {
    throw new Error("supabase-admin must never be imported in browser code.");
  }

  const { url, isConfigured } = getSupabaseEnv();
  const serviceKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    process.env.SUPABASE_SECRET_KEY?.trim() ||
    "";

  if (!isConfigured || !url || !serviceKey) {
    return null;
  }

  return createClient<Database>(url, serviceKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}
