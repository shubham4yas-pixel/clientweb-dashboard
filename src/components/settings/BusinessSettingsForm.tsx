"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Loader2,
  Save,
  ShieldAlert,
  Sliders,
  Users,
} from "lucide-react";
import { updateBusinessNameAction } from "@/app/actions/business";
import { Card } from "@/components/ui/BrandLogo";
import { CopyButton } from "@/components/ui/CopyButton";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatDateTime, formatRoleLabel } from "@/lib/formatters";
import type {
  BusinessUserRecord,
  ClientSettingsRecord,
  JsonValue,
} from "@/types/database";

interface BusinessSettingsFormProps {
  clientId: string;
  initialBusinessName: string;
  whatsappPhoneNumberId: string | null;
  createdAt: string | null;
  canEdit: boolean;
  currentUserId: string;
  settings: ClientSettingsRecord | null;
  members: BusinessUserRecord[];
  membersError: string | null;
}

function renderFeatureEntries(enabledFeatures: JsonValue): Array<{
  key: string;
  value: string;
  enabled: boolean | null;
}> {
  if (!enabledFeatures) return [];
  if (Array.isArray(enabledFeatures)) {
    return enabledFeatures
      .map((item) => String(item).trim())
      .filter(Boolean)
      .map((item) => ({ key: item, value: "Enabled", enabled: true }));
  }
  if (typeof enabledFeatures === "object") {
    return Object.entries(enabledFeatures).map(([key, val]) => {
      if (typeof val === "boolean") {
        return {
          key,
          value: val ? "Enabled" : "Disabled",
          enabled: val,
        };
      }
      return {
        key,
        value: val === null || val === undefined ? "—" : String(val),
        enabled: null,
      };
    });
  }
  return [];
}

export function BusinessSettingsForm({
  clientId,
  initialBusinessName,
  whatsappPhoneNumberId,
  createdAt,
  canEdit,
  currentUserId,
  settings,
  members,
  membersError,
}: BusinessSettingsFormProps) {
  const router = useRouter();
  const [businessName, setBusinessName] = useState(initialBusinessName);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [isPending, startTransition] = useTransition();

  const featureEntries = renderFeatureEntries(
    settings?.enabled_features ?? null,
  );
  const settingsEntries =
    settings?.settings && typeof settings.settings === "object"
      ? Object.entries(settings.settings)
      : [];

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canEdit) return;
    setFeedback(null);

    startTransition(async () => {
      const result = await updateBusinessNameAction({
        clientId,
        businessName,
      });

      if (!result.ok) {
        setFeedback({ type: "error", text: result.message });
        return;
      }

      setFeedback({ type: "success", text: result.message });
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Business Profile */}
        <Card className="p-6 lg:col-span-7">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#0B1528] text-blue-300">
              <Building2 className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Business Profile
              </h2>
              <p className="text-xs text-slate-500">
                Core tenant details stored in{" "}
                <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[11px]">
                  clients
                </code>
              </p>
            </div>
          </div>

          {!canEdit ? (
            <div
              role="note"
              className="mt-4 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950"
            >
              <ShieldAlert
                className="mt-0.5 h-4 w-4 shrink-0 text-amber-700"
                aria-hidden="true"
              />
              <span>
                Only business owners or admins can update the business profile.
              </span>
            </div>
          ) : null}

          {feedback ? (
            <div
              role={feedback.type === "error" ? "alert" : "status"}
              className={`mt-4 flex items-start gap-2 rounded-xl border p-3 text-sm ${
                feedback.type === "error"
                  ? "border-rose-200 bg-rose-50 text-rose-900"
                  : "border-emerald-200 bg-emerald-50 text-emerald-900"
              }`}
            >
              {feedback.type === "error" ? (
                <AlertCircle
                  className="mt-0.5 h-4 w-4 shrink-0 text-rose-600"
                  aria-hidden="true"
                />
              ) : (
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600"
                  aria-hidden="true"
                />
              )}
              <span>{feedback.text}</span>
            </div>
          ) : null}

          <form onSubmit={handleSubmit} className="mt-5 space-y-5">
            <div>
              <label
                htmlFor="business-name"
                className="block text-sm font-medium text-slate-900"
              >
                Business name
              </label>
              <input
                id="business-name"
                name="business_name"
                type="text"
                required
                minLength={2}
                maxLength={120}
                disabled={!canEdit || isPending}
                value={businessName}
                onChange={(event) => setBusinessName(event.target.value)}
                className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 focus:border-blue-600 focus:outline-none disabled:bg-slate-50 disabled:text-slate-500 sm:text-sm"
              />
            </div>

            <dl className="divide-y divide-slate-100 rounded-xl border border-slate-200/80 bg-slate-50/50 text-xs">
              <div className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                <dt className="font-medium uppercase tracking-wider text-slate-500">
                  Business ID (client_id)
                </dt>
                <dd className="flex items-center gap-2">
                  <span className="font-mono font-medium text-slate-900">
                    {clientId}
                  </span>
                  <CopyButton value={clientId} label="Copy Business ID" />
                </dd>
              </div>
              <div className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                <dt className="font-medium uppercase tracking-wider text-slate-500">
                  WhatsApp Channel
                </dt>
                <dd className="flex items-center gap-2">
                  <span className="font-mono text-slate-800">
                    {whatsappPhoneNumberId || "Not connected"}
                  </span>
                  <Link
                    href="/whatsapp"
                    className="font-semibold text-blue-600 hover:underline"
                  >
                    View
                  </Link>
                </dd>
              </div>
              <div className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                <dt className="font-medium uppercase tracking-wider text-slate-500">
                  Created At
                </dt>
                <dd className="text-slate-700">{formatDateTime(createdAt)}</dd>
              </div>
            </dl>

            {canEdit ? (
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={isPending || businessName === initialBusinessName}
                  className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-[#0B1528] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#172b4d] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isPending ? (
                    <>
                      <Loader2
                        className="h-4 w-4 animate-spin"
                        aria-hidden="true"
                      />
                      <span>Saving…</span>
                    </>
                  ) : (
                    <>
                      <Save className="h-4 w-4" aria-hidden="true" />
                      <span>Save Business Name</span>
                    </>
                  )}
                </button>
              </div>
            ) : null}
          </form>
        </Card>

        {/* Feature flags & settings metadata */}
        <Card className="p-6 lg:col-span-5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
              <Sliders className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Workspace Flags &amp; Config
              </h2>
              <p className="text-xs text-slate-500">
                Read from{" "}
                <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[11px]">
                  client_settings
                </code>
              </p>
            </div>
          </div>

          <div className="mt-5 space-y-5">
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Enabled Features
              </h3>
              {featureEntries.length === 0 ? (
                <p className="mt-2 rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-3.5 py-3 text-xs text-slate-500">
                  No feature flags configured in{" "}
                  <code className="font-mono">enabled_features</code>.
                </p>
              ) : (
                <ul className="mt-2 divide-y divide-slate-100 rounded-xl border border-slate-200/80 bg-slate-50/50">
                  {featureEntries.map((entry) => (
                    <li
                      key={entry.key}
                      className="flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs"
                    >
                      <span className="font-mono text-slate-700">
                        {entry.key}
                      </span>
                      <StatusBadge
                        label={entry.value}
                        tone={
                          entry.enabled === true
                            ? "success"
                            : entry.enabled === false
                              ? "neutral"
                              : "info"
                        }
                      />
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Workspace JSON Settings
              </h3>
              {settingsEntries.length === 0 ? (
                <p className="mt-2 rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-3.5 py-3 text-xs text-slate-500">
                  No additional workspace keys stored in{" "}
                  <code className="font-mono">settings</code>.
                </p>
              ) : (
                <dl className="mt-2 divide-y divide-slate-100 rounded-xl border border-slate-200/80 bg-slate-50/50 text-xs">
                  {settingsEntries.map(([key, value]) => (
                    <div
                      key={key}
                      className="flex flex-col gap-1 px-3.5 py-2.5 sm:flex-row sm:justify-between"
                    >
                      <dt className="font-mono text-slate-600">{key}</dt>
                      <dd className="break-all font-medium text-slate-900">
                        {typeof value === "object"
                          ? JSON.stringify(value)
                          : String(value ?? "—")}
                      </dd>
                    </div>
                  ))}
                </dl>
              )}
            </div>
          </div>
        </Card>
      </div>

      {/* Authorized Memberships */}
      <Card className="p-6">
        <div className="flex flex-col gap-2 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
              <Users className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Workspace Members
              </h2>
              <p className="text-xs text-slate-500">
                Memberships visible under your Supabase RLS policies in{" "}
                <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[11px]">
                  business_users
                </code>
              </p>
            </div>
          </div>
          <StatusBadge label="Invites not enabled in v1" tone="neutral" />
        </div>

        {membersError ? (
          <p role="alert" className="mt-4 text-xs text-rose-700">
            Could not load team memberships: {membersError}
          </p>
        ) : members.length === 0 ? (
          <p className="mt-4 text-xs text-slate-500">
            No member records returned for this workspace.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <caption className="sr-only">
                Business user memberships for {businessName}
              </caption>
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th scope="col" className="py-2.5 pr-4 font-semibold">
                    Auth User ID
                  </th>
                  <th scope="col" className="px-4 py-2.5 font-semibold">
                    Role
                  </th>
                  <th scope="col" className="pl-4 py-2.5 font-semibold">
                    Added
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {members.map((member) => {
                  const isYou = member.user_id === currentUserId;
                  return (
                    <tr key={member.id}>
                      <td className="py-3 pr-4 font-mono text-slate-800">
                        <span>{member.user_id}</span>
                        {isYou ? (
                          <span className="ml-2 rounded-full bg-blue-50 px-2 py-0.5 font-sans text-[11px] font-semibold text-blue-700">
                            You
                          </span>
                        ) : null}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge
                          label={formatRoleLabel(member.role)}
                          tone={
                            member.role.toLowerCase() === "owner"
                              ? "info"
                              : "neutral"
                          }
                          withIcon={false}
                        />
                      </td>
                      <td className="pl-4 py-3 text-slate-600">
                        {formatDateTime(member.created_at)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
