import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import {
  CheckCircle2,
  ExternalLink,
  KeyRound,
  ShieldCheck,
  Smartphone,
  Webhook,
} from "lucide-react";
import { Card } from "@/components/ui/BrandLogo";
import { CopyButton } from "@/components/ui/CopyButton";
import { PageSkeleton } from "@/components/ui/Skeletons";
import { PageHeader } from "@/components/ui/StateBlocks";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { getWorkspaceContext } from "@/lib/auth/workspace";
import { formatDateTime } from "@/lib/formatters";

export const metadata: Metadata = {
  title: "WhatsApp",
};

const SETUP_STEPS = [
  {
    title: "Create or select a Meta Developer App",
    description:
      "In Meta for Developers, open your Business app with the WhatsApp product enabled and confirm your Business Portfolio.",
  },
  {
    title: "Copy your WhatsApp Phone Number ID",
    description:
      "Under WhatsApp → API Setup (or WhatsApp Manager → Phone Numbers), copy the numeric Phone Number ID linked to your business line.",
  },
  {
    title: "Keep API access tokens in server secrets",
    description:
      "Store your permanent System User access token and Meta App Secret inside your webhook worker secrets—never in the browser dashboard.",
  },
  {
    title: "Verify webhook routing & workspace link",
    description:
      "Confirm your Meta webhook targets your Cloudflare Worker callback URL with the messages field subscribed and matches this Phone Number ID.",
  },
];

async function WhatsAppContent() {
  const workspace = await getWorkspaceContext();
  const active = workspace.activeMembership;
  if (!active) return null;

  const client = active.client;
  const phoneNumberId = client?.whatsapp_phone_number_id?.trim() || null;
  const businessName = client?.business_name?.trim() || active.clientId;
  const isConfigured = Boolean(phoneNumberId);

  return (
    <div className="space-y-6">
      <PageHeader
        title="WhatsApp Channel"
        description={`Connection status and setup checklist for ${businessName}.`}
        badge={
          <StatusBadge
            label={isConfigured ? "Connected" : "Not Connected"}
            tone={isConfigured ? "success" : "warning"}
          />
        }
      />

      {/* Connection summary */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="relative overflow-hidden p-6 lg:col-span-7">
          <div
            aria-hidden="true"
            style={{ backgroundImage: "var(--cw-grad-channel)" }}
            className="pointer-events-none absolute inset-x-0 top-0 h-20 opacity-65"
          />
          <div className="relative flex items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              <div
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border ${
                  isConfigured
                    ? "border-emerald-300/60 bg-emerald-50 text-emerald-700 dark:border-emerald-400/25 dark:bg-emerald-500/15 dark:text-emerald-300"
                    : "border-amber-300/60 bg-amber-50 text-amber-700 dark:border-amber-400/25 dark:bg-amber-500/15 dark:text-amber-300"
                }`}
              >
                <Smartphone className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-[var(--cw-ink)]">
                  Connected Phone Number
                </h2>
                <p className="text-xs text-[var(--cw-muted)]">
                  WhatsApp Cloud API channel status
                </p>
              </div>
            </div>
            <StatusBadge
              label={isConfigured ? "Active" : "Pending Setup"}
              tone={isConfigured ? "success" : "warning"}
            />
          </div>

          <dl className="relative mt-6 divide-y divide-[var(--cw-border)] rounded-xl border border-[var(--cw-border)] bg-[var(--cw-surface-subtle)]/75 text-sm">
            <div className="flex flex-col gap-1 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
              <dt className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--cw-muted)]">
                Connection Status
              </dt>
              <dd className="font-medium text-[var(--cw-ink)]">
                {isConfigured
                  ? "Phone Number ID assigned to workspace"
                  : "No WhatsApp Phone Number ID linked"}
              </dd>
            </div>

            <div className="flex flex-col gap-1.5 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
              <dt className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--cw-muted)]">
                WhatsApp Phone Number ID
              </dt>
              <dd className="flex items-center gap-2">
                {phoneNumberId ? (
                  <>
                    <span className="rounded-lg border border-[var(--cw-border)] bg-[var(--cw-surface)] px-2.5 py-1 font-mono text-xs font-medium text-[var(--cw-ink)]">
                      {phoneNumberId}
                    </span>
                    <CopyButton
                      value={phoneNumberId}
                      label="Copy WhatsApp Phone Number ID"
                    />
                  </>
                ) : (
                  <span className="text-xs text-[var(--cw-muted)]">
                    Not configured
                  </span>
                )}
              </dd>
            </div>

            <div className="flex flex-col gap-1 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
              <dt className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--cw-muted)]">
                Workspace ID
              </dt>
              <dd className="font-mono text-xs text-[var(--cw-ink-secondary)]">
                {active.clientId}
              </dd>
            </div>

            <div className="flex flex-col gap-1 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
              <dt className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--cw-muted)]">
                Workspace Created
              </dt>
              <dd className="text-xs text-[var(--cw-ink-secondary)]">
                {formatDateTime(client?.created_at)}
              </dd>
            </div>
          </dl>

          <p className="mt-4 text-xs leading-relaxed text-[var(--cw-muted)]">
            Incoming WhatsApp messages and AI assistant replies are processed
            automatically by your dedicated webhook worker.
          </p>
        </Card>

        {/* Security & architecture card */}
        <Card className="flex flex-col justify-between p-6 lg:col-span-5">
          <div className="space-y-4">
            <div className="flex items-center gap-2.5">
              <div
                style={{ backgroundImage: "var(--cw-grad-brand)" }}
                className="flex h-9 w-9 items-center justify-center rounded-xl text-white shadow-xs"
              >
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              </div>
              <h2 className="text-base font-semibold text-[var(--cw-ink)]">
                Security &amp; Webhook Routing
              </h2>
            </div>

            <ul className="space-y-3 text-xs leading-relaxed text-[var(--cw-ink-secondary)]">
              <li className="flex items-start gap-2.5">
                <KeyRound
                  className="mt-0.5 h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400"
                  aria-hidden="true"
                />
                <span>
                  Meta permanent access tokens, verify tokens, and app secrets
                  stay strictly on the server and are never exposed in the
                  browser.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <Webhook
                  className="mt-0.5 h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400"
                  aria-hidden="true"
                />
                <span>
                  Your existing webhook configuration routes incoming customer
                  conversations directly to this workspace using its Phone
                  Number ID.
                </span>
              </li>
            </ul>
          </div>

          <div
            style={{ backgroundImage: "var(--cw-grad-hero-wash)" }}
            className="mt-6 rounded-xl border border-[var(--cw-border)] bg-[var(--cw-surface-subtle)]/70 p-4"
          >
            <p className="text-xs font-semibold text-[var(--cw-ink)]">
              Inspect live conversations
            </p>
            <p className="mt-1 text-xs text-[var(--cw-muted)]">
              Review real messages received by this WhatsApp line in the
              Conversations inbox.
            </p>
            <Link
              href="/conversations"
              className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 transition-colors hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
            >
              <span>Go to Conversations</span>
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </Card>
      </div>

      {/* Setup guide */}
      <Card className="p-6">
        <h2 className="text-base font-semibold text-[var(--cw-ink)]">
          WhatsApp Cloud API Setup Checklist
        </h2>
        <p className="mt-1 text-sm text-[var(--cw-muted)]">
          Reference steps for connecting or verifying a WhatsApp Business phone
          number.
        </p>

        <ol className="mt-5 grid gap-4 md:grid-cols-2">
          {SETUP_STEPS.map((step, index) => (
            <li
              key={step.title}
              className="flex items-start gap-3.5 rounded-xl border border-[var(--cw-border)] bg-[var(--cw-surface-subtle)]/65 p-4"
            >
              <span
                style={{ backgroundImage: "var(--cw-grad-brand)" }}
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold text-white tabular-nums shadow-xs"
              >
                {index + 1}
              </span>
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-[var(--cw-ink)]">
                  {step.title}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[var(--cw-muted)]">
                  {step.description}
                </p>
              </div>
            </li>
          ))}
        </ol>

        <div className="mt-5 flex items-center gap-2 rounded-xl border border-blue-200/80 bg-blue-50/75 px-4 py-3 text-xs text-blue-950 dark:border-blue-400/25 dark:bg-blue-500/10 dark:text-blue-200">
          <CheckCircle2
            className="h-4 w-4 shrink-0 text-blue-700 dark:text-blue-400"
            aria-hidden="true"
          />
          <span>
            This status view is read-only — your live webhook worker settings
            remain untouched.
          </span>
        </div>
      </Card>
    </div>
  );
}

export default function WhatsAppPage() {
  return (
    <Suspense fallback={<PageSkeleton cards={2} rows={4} />}>
      <WhatsAppContent />
    </Suspense>
  );
}
