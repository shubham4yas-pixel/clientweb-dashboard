import { getSupabaseEnv, type SupabaseEnvConfig } from "@/lib/supabase/env";

export type SupabaseHealthState = "ok" | "unconfigured" | "unreachable";

export interface HealthCheckReport {
  ok: boolean;
  status: "ok" | "degraded";
  checks: {
    app: "ok";
    supabase: SupabaseHealthState;
  };
  timestamp: string;
}

export interface HealthCheckDeps {
  getEnv?: () => SupabaseEnvConfig;
  getServiceKey?: () => string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

const DEFAULT_HEALTH_TIMEOUT_MS = 4000;

/**
 * Verifies Next.js server readiness and Supabase connectivity without exposing
 * credentials, internal URLs, or database details.
 */
export async function checkAppHealth(
  deps: HealthCheckDeps = {},
): Promise<HealthCheckReport> {
  const getEnv = deps.getEnv ?? getSupabaseEnv;
  const fetchImpl = deps.fetchImpl ?? fetch;
  const timeoutMs = deps.timeoutMs ?? DEFAULT_HEALTH_TIMEOUT_MS;
  const env = getEnv();

  if (!env.isConfigured) {
    return {
      ok: false,
      status: "degraded",
      checks: {
        app: "ok",
        supabase: "unconfigured",
      },
      timestamp: new Date().toISOString(),
    };
  }

  const serviceKey =
    deps.getServiceKey?.() ??
    (process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
      process.env.SUPABASE_SECRET_KEY?.trim() ||
      "");

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const authHealthRes = await fetchImpl(`${env.url}/auth/v1/health`, {
      method: "GET",
      headers: {
        apikey: env.anonKey,
      },
      cache: "no-store",
      signal: controller.signal,
    });

    if (!authHealthRes.ok) {
      return {
        ok: false,
        status: "degraded",
        checks: {
          app: "ok",
          supabase: "unreachable",
        },
        timestamp: new Date().toISOString(),
      };
    }

    if (serviceKey) {
      const dbRes = await fetchImpl(
        `${env.url}/rest/v1/clients?select=id&limit=1`,
        {
          method: "HEAD",
          headers: {
            apikey: serviceKey,
            Authorization: `Bearer ${serviceKey}`,
          },
          cache: "no-store",
          signal: controller.signal,
        },
      );

      if (!dbRes.ok) {
        return {
          ok: false,
          status: "degraded",
          checks: {
            app: "ok",
            supabase: "unreachable",
          },
          timestamp: new Date().toISOString(),
        };
      }
    }

    return {
      ok: true,
      status: "ok",
      checks: {
        app: "ok",
        supabase: "ok",
      },
      timestamp: new Date().toISOString(),
    };
  } catch {
    return {
      ok: false,
      status: "degraded",
      checks: {
        app: "ok",
        supabase: "unreachable",
      },
      timestamp: new Date().toISOString(),
    };
  } finally {
    clearTimeout(timer);
  }
}
