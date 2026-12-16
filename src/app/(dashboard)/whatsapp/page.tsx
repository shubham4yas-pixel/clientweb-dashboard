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
      "In Meta for Developers, open your Business app with the WhatsApp product added and verify your Business Portfolio.",
  },
  {
    title: "Locate your WhatsApp Phone Number ID",
    description:
      "Under WhatsApp → API Setup (or WhatsApp Manager → Phone Numbers), copy the numeric Phone Number ID associated with your business number.",
  },
  {
    title: "Keep API access tokens in server secrets only",
    description:
      "Store your permanent System User access token and Meta App Secret inside your Cloudflare Worker secrets. Never paste tokens into browser-side environment variables or database settings.",
  },
  {
    title: "Confirm webhook subscription & client mapping",
    description:
      "Ensure your Meta webhook points to your existing Cloudflare Worker callback URL with the messages field subscribed, and that clients.whatsapp_phone_number_id matches this Phone Number ID.",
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
        title="WhatsApp"
        description={`Channel connection status and Meta WhatsApp Cloud API setup reference for ${businessName}.`}
        badge={
          <StatusBadge
            label={isConfigured ? "Phone Number ID Linked" : "Not Connected"}
            tone={isConfigured ? "success" : "warning"}
          />
        }
      />

      {/* Connection summary */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="p-6 lg:col-span-7">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              <div
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border ${
                  isConfigured
                    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                    : "border-amber-200 bg-amber-50 text-amber-700"
                }`}
              >
                <Smartphone className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Connected Phone Number Status
                </h2>
                <p className="text-xs text-slate-500">
                  Read from{" "}
                  <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[11px]">
                    clients.whatsapp_phone_number_id
                  </code>
                </p>
              </div>
            </div>
            <StatusBadge
              label={isConfigured ? "Configured" : "Pending Setup"}
              tone={isConfigured ? "success" : "warning"}
            />
          </div>

          <dl className="mt-6 divide-y divide-slate-100 rounded-xl border border-slate-200/80 bg-slate-50/50 text-sm">
            <div className="flex flex-col gap-1 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
              <dt className="text-xs font-medium uppercase tracking-wider text-slate-500">
                Connection Status
              </dt>
              <dd className="font-medium text-slate-900">
                {isConfigured
                  ? "Phone Number ID assigned to workspace"
                  : "No WhatsApp Phone Number ID linked"}
              </dd>
            </div>

            <div className="flex flex-col gap-1.5 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
              <dt className="text-xs font-medium uppercase tracking-wider text-slate-500">
                WhatsApp Phone Number ID
              </dt>
              <dd className="flex items-center gap-2">
                {phoneNumberId ? (
                  <>
                    <span className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-mono text-xs font-medium text-slate-900">
                      {phoneNumberId}
                    </span>
                    <CopyButton
                      value={phoneNumberId}
                      label="Copy WhatsApp Phone Number ID"
                    />
                  </>
                ) : (
                  <span className="text-xs text-slate-500">Not configured</span>
                )}
              </dd>
            </div>

            <div className="flex flex-col gap-1 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
              <dt className="text-xs font-medium uppercase tracking-wider text-slate-500">
                Workspace Client ID
              </dt>
              <dd className="font-mono text-xs text-slate-800">
                {active.clientId}
              </dd>
            </div>

            <div className="flex flex-col gap-1 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
              <dt className="text-xs font-medium uppercase tracking-wider text-slate-500">
                Business Record Created
              </dt>
              <dd className="text-xs text-slate-700">
                {formatDateTime(client?.created_at)}
              </dd>
            </div>
          </dl>

          <p className="mt-4 text-xs leading-relaxed text-slate-500">
            Status reflects the WhatsApp Phone Number ID configured in your
            Supabase{" "}
            <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[11px]">
              clients
            </code>{" "}
            table. Live Meta webhook delivery and outbound replies are handled
            by your existing Cloudflare Worker.
          </p>
        </Card>

        {/* Security & architecture card */}
        <Card className="flex flex-col justify-between p-6 lg:col-span-5">
          <div className="space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#0B1528] text-blue-300">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              </div>
              <h2 className="text-base font-semibold text-slate-900">
                Secret &amp; Webhook Isolation
              </h2>
            </div>

            <ul className="space-y-3 text-xs leading-relaxed text-slate-600">
              <li className="flex items-start gap-2.5">
                <KeyRound
                  className="mt-0.5 h-4 w-4 shrink-0 text-blue-600"
                  aria-hidden="true"
                />
                <span>
                  Meta permanent access tokens, verify tokens, and app secrets
                  are intentionally excluded from the browser dashboard and never
                  stored in frontend code.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <Webhook
                  className="mt-0.5 h-4 w-4 shrink-0 text-blue-600"
                  aria-hidden="true"
                />
                <span>
                  Your existing Cloudflare Worker webhook route remains untouched.
                  Incoming webhooks match{" "}
                  <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[11px]">
                    whatsapp_phone_number_id
                  </code>{" "}
                  to isolate transcripts per business.
                </span>
              </li>
            </ul>
          </div>

          <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-4">
            <p className="text-xs font-semibold text-slate-800">
              Need to inspect incoming messages?
            </p>
            <p className="mt-1 text-xs text-slate-600">
              View real messages received by your linked Phone Number ID in the
              Conversations inbox.
            </p>
            <Link
              href="/conversations"
              className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:text-blue-700"
            >
              <span>Go to Conversations</span>
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </Card>
      </div>

      {/* Setup guide */}
      <Card className="p-6">
        <h2 className="text-base font-semibold text-slate-900">
          WhatsApp Cloud API Setup Instructions
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Follow these steps when onboarding or verifying a WhatsApp Business
          phone number with ClientWeb.
        </p>

        <ol className="mt-5 grid gap-4 md:grid-cols-2">
          {SETUP_STEPS.map((step, index) => (
            <li
              key={step.title}
              className="flex items-start gap-3.5 rounded-xl border border-slate-200/80 bg-slate-50/50 p-4"
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#0B1528] text-xs font-semibold text-white tabular-nums">
                {index + 1}
              </span>
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-slate-900">
                  {step.title}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  {step.description}
                </p>
              </div>
            </li>
          ))}
        </ol>

        <div className="mt-5 flex items-center gap-2 rounded-xl border border-blue-100 bg-blue-50/70 px-4 py-3 text-xs text-blue-950">
          <CheckCircle2
            className="h-4 w-4 shrink-0 text-blue-700"
            aria-hidden="true"
          />
          <span>
            No automatic webhook or Cloudflare Worker modifications are performed
            from this page.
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
