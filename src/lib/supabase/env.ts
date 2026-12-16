/**
 * Public Supabase environment validation.
 * Only NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY are permitted.
 */

export interface SupabaseEnvConfig {
  url: string;
  anonKey: string;
  isConfigured: boolean;
}

export function getSupabaseEnv(): SupabaseEnvConfig {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? "";
  const hasValidUrl = /^https?:\/\/.+/i.test(url);

  return {
    url,
    anonKey,
    isConfigured: hasValidUrl && anonKey.length > 0,
  };
}
