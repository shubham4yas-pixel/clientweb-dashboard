import { Suspense } from "react";
import type { Metadata } from "next";
import { Bot, MessageSquare, ShieldCheck } from "lucide-react";
import { LoginForm } from "@/components/auth/LoginForm";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { sanitizeRelativePath } from "@/lib/security/redirect";
import { getSupabaseEnv } from "@/lib/supabase/env";

export const metadata: Metadata = {
  title: "Sign In",
};

async function LoginContent({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const params = await searchParams;
  const { isConfigured } = getSupabaseEnv();

  const nextPath = sanitizeRelativePath(params.next, "/overview");

  const initialError =
    params.error === "auth_callback_failed"
      ? "Your verification link expired or could not be confirmed. Please sign in below."
      : null;

  return (
    <LoginForm
      isSupabaseConfigured={isConfigured}
      nextPath={nextPath}
      initialError={initialError}
    />
  );
}

export default function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  return (
    <div className="grid min-h-dvh bg-[var(--cw-canvas)] lg:grid-cols-12">
      {/* Left ReSchools-inspired royal-navy & indigo showcase */}
      <aside
        style={{ backgroundImage: "var(--cw-grad-navy-depth)" }}
        className="relative hidden flex-col justify-between overflow-hidden p-10 text-white lg:col-span-5 lg:flex xl:p-12"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-blue-500/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -left-16 h-72 w-72 rounded-full bg-indigo-500/20 blur-3xl"
        />

        <div className="relative z-10">
          <BrandLogo variant="light" />
        </div>

        <div className="relative z-10 space-y-8">
          <div className="space-y-3">
            <span className="inline-flex items-center rounded-full border border-blue-400/30 bg-blue-500/15 px-3 py-1 text-xs font-medium text-blue-200">
              WhatsApp AI Customer Platform
            </span>
            <h1 className="text-3xl font-semibold leading-tight tracking-[-0.02em] text-white xl:text-4xl">
              Every customer chat and AI workflow, clearly organized.
            </h1>
            <p className="max-w-md text-sm leading-relaxed text-slate-300">
              Monitor live WhatsApp conversations, customer context, and
              assistant behavior across your authorized workspaces in one fast
              hub.
            </p>
          </div>

          <ul className="space-y-4">
            <li className="flex items-start gap-3.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-blue-200">
                <MessageSquare className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <p className="text-sm font-medium text-white">
                  Chronological WhatsApp inbox
                </p>
                <p className="text-xs text-slate-300/85">
                  Review inbound customer messages alongside AI replies and
                  saved preferences.
                </p>
              </div>
            </li>
            <li className="flex items-start gap-3.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-indigo-200">
                <Bot className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <p className="text-sm font-medium text-white">
                  Tailored assistant controls
                </p>
                <p className="text-xs text-slate-300/85">
                  Refine instructions, tone, response boundaries, and human
                  escalation fallbacks.
                </p>
              </div>
            </li>
            <li className="flex items-start gap-3.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-emerald-300">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <p className="text-sm font-medium text-white">
                  Enterprise workspace isolation
                </p>
                <p className="text-xs text-slate-300/85">
                  Every business workspace stays strictly separated with
                  role-based permissions.
                </p>
              </div>
            </li>
          </ul>
        </div>

        <p className="relative z-10 text-xs text-slate-400">
          ClientWeb · Built for modern WhatsApp customer operations
        </p>
      </aside>

      {/* Right login card with subtle atmospheric gradient wash */}
      <main
        style={{ backgroundImage: "var(--cw-grad-hero-wash)" }}
        className="flex flex-col items-center justify-center px-4 py-10 sm:px-8 lg:col-span-7"
      >
        <div className="cw-page-enter w-full max-w-md space-y-7">
          <div className="flex justify-center lg:hidden">
            <BrandLogo variant="dark" />
          </div>

          <div className="cw-card p-7 sm:p-8">
            <div className="mb-6">
              <h2 className="text-xl font-semibold tracking-[-0.015em] text-[var(--cw-ink)]">
                Sign in to your workspace
              </h2>
              <p className="mt-1 text-sm text-[var(--cw-muted)]">
                Enter your account credentials to continue to ClientWeb.
              </p>
            </div>

            <Suspense
              fallback={
                <div className="space-y-4" aria-busy="true">
                  <div className="h-11 w-full animate-pulse rounded-xl bg-slate-200/70 dark:bg-slate-800/70" />
                  <div className="h-11 w-full animate-pulse rounded-xl bg-slate-200/70 dark:bg-slate-800/70" />
                  <div className="h-11 w-full animate-pulse rounded-xl bg-slate-200/90 dark:bg-slate-800/90" />
                </div>
              }
            >
              <LoginContent searchParams={searchParams} />
            </Suspense>
          </div>
        </div>
      </main>
    </div>
  );
}
