import { Suspense } from "react";
import type { Metadata } from "next";
import { Bot, MessageSquare, ShieldCheck } from "lucide-react";
import { LoginForm } from "@/components/auth/LoginForm";
import { BrandLogo } from "@/components/ui/BrandLogo";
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

  const nextPath =
    params.next && params.next.startsWith("/") && !params.next.startsWith("//")
      ? params.next
      : "/overview";

  const initialError =
    params.error === "auth_callback_failed"
      ? "Authentication link expired or could not be verified. Please sign in below."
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
    <div className="grid min-h-dvh bg-slate-50 lg:grid-cols-12">
      {/* Left enterprise navy showcase */}
      <aside className="relative hidden flex-col justify-between bg-[#0B1528] p-10 text-white lg:col-span-5 lg:flex xl:p-12">
        <div>
          <BrandLogo variant="light" />
        </div>

        <div className="space-y-8">
          <div className="space-y-3">
            <span className="inline-flex items-center rounded-full border border-blue-400/30 bg-blue-500/15 px-3 py-1 text-xs font-medium text-blue-200">
              Multi-Tenant WhatsApp AI Platform
            </span>
            <h1 className="text-3xl font-semibold tracking-tight text-white">
              Manage every WhatsApp conversation and AI assistant in one place.
            </h1>
            <p className="max-w-md text-sm leading-relaxed text-slate-300">
              ClientWeb isolates customer transcripts, memory, and assistant
              behavior per authorized business workspace using Supabase Auth and
              PostgreSQL row-level security.
            </p>
          </div>

          <ul className="space-y-4">
            <li className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-800/80 text-blue-300">
                <MessageSquare className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <p className="text-sm font-medium text-white">
                  Real-time WhatsApp transcript history
                </p>
                <p className="text-xs text-slate-400">
                  Review inbound customer inquiries and AI responses chronologically.
                </p>
              </div>
            </li>
            <li className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-800/80 text-blue-300">
                <Bot className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <p className="text-sm font-medium text-white">
                  Configurable AI assistant controls
                </p>
                <p className="text-xs text-slate-400">
                  Update instructions, business type, response scope, and fallback copy.
                </p>
              </div>
            </li>
            <li className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-800/80 text-blue-300">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <p className="text-sm font-medium text-white">
                  Strict tenant-scoped security
                </p>
                <p className="text-xs text-slate-400">
                  Session-authenticated queries enforced by PostgreSQL RLS policies.
                </p>
              </div>
            </li>
          </ul>
        </div>

        <p className="text-xs text-slate-400">
          ClientWeb Dashboard · Protected by Supabase Auth
        </p>
      </aside>

      {/* Right login card */}
      <main className="flex flex-col items-center justify-center px-4 py-10 sm:px-8 lg:col-span-7">
        <div className="w-full max-w-md space-y-7">
          <div className="flex justify-center lg:hidden">
            <BrandLogo variant="dark" />
          </div>

          <div className="rounded-2xl border border-slate-200/90 bg-white p-7 shadow-sm sm:p-8">
            <div className="mb-6">
              <h1 className="text-xl font-semibold tracking-tight text-slate-900">
                Sign in to your workspace
              </h1>
              <p className="mt-1 text-sm text-slate-600">
                Enter your Supabase account credentials to access your business
                dashboard.
              </p>
            </div>

            <Suspense
              fallback={
                <div className="space-y-4" aria-busy="true">
                  <div className="h-11 w-full animate-pulse rounded-xl bg-slate-100" />
                  <div className="h-11 w-full animate-pulse rounded-xl bg-slate-100" />
                  <div className="h-11 w-full animate-pulse rounded-xl bg-slate-200" />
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
