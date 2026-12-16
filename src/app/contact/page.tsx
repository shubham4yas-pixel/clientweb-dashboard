import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, ShieldCheck } from "lucide-react";
import { DemoRequestForm } from "@/components/marketing/DemoRequestForm";
import { MarketingFooter } from "@/components/marketing/MarketingFooter";
import { MarketingNavbar } from "@/components/marketing/MarketingNavbar";

export const metadata: Metadata = {
  title: "Book a Demo & Contact",
  description:
    "Request a ClientWeb walkthrough for your business WhatsApp AI assistant workspace.",
  alternates: {
    canonical: "/contact",
  },
  openGraph: {
    title: "Book a Demo & Contact | ClientWeb",
    description:
      "Request a ClientWeb walkthrough for your business WhatsApp AI assistant workspace.",
    url: "/contact",
  },
};

export default function ContactPage() {
  return (
    <div className="min-h-dvh bg-[var(--cw-canvas)] text-[var(--cw-ink)]">
      <MarketingNavbar />

      <main className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-20 lg:px-8">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--cw-muted)] transition-colors hover:text-[var(--cw-ink)]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to overview</span>
        </Link>

        <div className="mt-8 grid gap-10 lg:grid-cols-12 lg:items-start">
          <div className="space-y-6 lg:col-span-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
              Request a Demo
            </p>
            <h1 className="cw-text-balance text-3xl font-semibold tracking-[-0.025em] text-[var(--cw-ink)] sm:text-4xl">
              Bring ClientWeb to your business WhatsApp number.
            </h1>
            <p className="cw-text-pretty text-base leading-relaxed text-[var(--cw-ink-secondary)]">
              Share a quick outline of your business and customer questions.
              Our onboarding process walks through configuring your assistant
              instructions, Knowledge Base, and WhatsApp Cloud API webhook.
            </p>

            <div className="cw-card space-y-3 p-5 text-sm text-[var(--cw-ink-secondary)]">
              <div className="flex items-start gap-2.5">
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400"
                  aria-hidden="true"
                />
                <span>
                  Dedicated tenant workspace with WhatsApp Phone Number ID
                  routing
                </span>
              </div>
              <div className="flex items-start gap-2.5">
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400"
                  aria-hidden="true"
                />
                <span>
                  Live FAQs, Business Info, and Products &amp; Services sync
                </span>
              </div>
              <div className="flex items-start gap-2.5">
                <ShieldCheck
                  className="mt-0.5 h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400"
                  aria-hidden="true"
                />
                <span>
                  Honest submission handling with immediate confirmation receipt
                </span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7">
            <DemoRequestForm />
          </div>
        </div>
      </main>

      <MarketingFooter />
    </div>
  );
}
