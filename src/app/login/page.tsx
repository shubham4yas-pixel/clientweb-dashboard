import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Layers, MessageSquare, Workflow } from "lucide-react";
import { LoginForm } from "@/components/auth/LoginForm";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { sanitizeRelativePath } from "@/lib/security/redirect";
import { getSupabaseEnv } from "@/lib/supabase/env";

export const metadata: Metadata = {
  title: "Sign In",
  alternates: {
    canonical: "/login",
  },
};

const PLATFORM_HIGHLIGHTS = [
  {
    title: "Unified customer communication",
    description:
      "Manage customer interactions across WhatsApp, email and other connected channels.",
    icon: MessageSquare,
  },
  {
    title: "Intelligent workflow automation",
    description:
      "Automate enquiries, follow-ups, customer support and repetitive business processes.",
    icon: Workflow,
  },
  {
    title: "Connected business operations",
    description:
      "Bring customer context, CRM data, business information and team workflows into one organised workspace.",
    icon: Layers,
  },
];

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
    <div className="flex min-h-dvh w-full max-w-full flex-col overflow-x-hidden bg-[var(--cw-canvas)] md:grid md:grid-cols-12">
      {/* Mobile compact brand header */}
      <header
        style={{ backgroundImage: "var(--cw-grad-navy-depth)" }}
        className="relative overflow-hidden border-b border-white/10 px-4 py-4 text-white sm:px-6 md:hidden"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-16 h-40 w-40 rounded-full bg-blue-500/15 blur-2xl"
        />
        <div className="relative z-10 mx-auto flex w-full max-w-md flex-col items-start gap-2.5">
          <div className="inline-flex w-fit max-w-full items-center rounded-xl border border-white/25 bg-white px-3 py-1.5 shadow-sm">
            <BrandLogo variant="dark" onLightSurface showSubtitle />
          </div>
          <p className="text-xs leading-relaxed text-slate-300/90">
            One platform for every customer relationship.
          </p>
        </div>
      </header>

      {/* Tablet & Desktop deep-navy brand & platform positioning panel */}
      <aside
        style={{ backgroundImage: "var(--cw-grad-navy-depth)" }}
        className="relative hidden min-w-0 flex-col justify-between overflow-hidden border-r border-white/10 text-white md:col-span-5 md:flex md:p-6 lg:p-10 xl:p-12"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-28 -top-28 h-80 w-80 rounded-full bg-blue-500/12 blur-3xl"
        />

        <div className="relative z-10">
          <div className="inline-flex w-fit max-w-full items-center rounded-xl border border-white/25 bg-white px-3.5 py-2 shadow-sm">
            <BrandLogo variant="dark" onLightSurface showSubtitle />
          </div>
        </div>

        <div className="relative z-10 my-auto py-6 lg:py-10">
          <div className="space-y-3 lg:space-y-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-blue-300/90">
              BUSINESS COMMUNICATION &amp; CUSTOMER OPERATIONS
            </p>
            <h1 className="cw-text-balance text-2xl font-semibold leading-[1.15] tracking-[-0.025em] text-white lg:text-3xl xl:text-[2.25rem]">
              One platform for every customer relationship.
            </h1>
            <p className="cw-text-pretty max-w-md text-xs leading-relaxed text-slate-300/90 lg:text-sm">
              Bring customer conversations, business workflows, and operational
              insights together. Manage communication across channels, automate
              repetitive work, and deliver more consistent customer experiences.
            </p>
          </div>

          <ul className="mt-6 space-y-4 border-t border-white/10 pt-6 lg:mt-9 lg:space-y-5 lg:pt-8">
            {PLATFORM_HIGHLIGHTS.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.title} className="flex items-start gap-3">
                  <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/12 bg-white/[0.06] text-blue-300">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0 space-y-1">
                    <p className="text-sm font-medium leading-snug text-white">
                      {item.title}
                    </p>
                    <p className="text-xs leading-relaxed text-slate-300/80">
                      {item.description}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="relative z-10 flex items-center justify-between border-t border-white/10 pt-4 text-xs text-slate-400 lg:pt-5">
          <span>ClientWeb · Customer Communication &amp; Automation</span>
        </div>
      </aside>

      {/* Right clean workspace sign-in panel */}
      <main
        style={{ backgroundImage: "var(--cw-grad-hero-wash)" }}
        className="flex w-full min-w-0 flex-1 flex-col items-center justify-center px-4 py-6 sm:px-6 sm:py-8 md:col-span-7 md:px-6 md:py-10 lg:px-10"
      >
        <div className="cw-page-enter w-full min-w-0 max-w-md space-y-5 md:max-w-[384px] lg:max-w-md">
          <div className="cw-card w-full min-w-0 p-5 sm:p-6 lg:p-8">
            <div className="mb-5 lg:mb-6">
              <h2 className="text-xl font-semibold tracking-[-0.015em] text-[var(--cw-ink)]">
                Sign in to your workspace
              </h2>
              <p className="mt-1.5 text-sm text-[var(--cw-muted)]">
                Access your authorized business workspace, customer context, and
                automation tools.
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

          <p className="px-2 text-center text-xs leading-relaxed text-[var(--cw-muted)]">
            Workspace access verified per member ·{" "}
            <Link
              href="/terms"
              className="underline underline-offset-2 hover:text-[var(--cw-ink)]"
            >
              Terms
            </Link>{" "}
            ·{" "}
            <Link
              href="/privacy"
              className="underline underline-offset-2 hover:text-[var(--cw-ink)]"
            >
              Privacy
            </Link>{" "}
            ·{" "}
            <Link
              href="/acceptable-use"
              className="underline underline-offset-2 hover:text-[var(--cw-ink)]"
            >
              Acceptable Use
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
