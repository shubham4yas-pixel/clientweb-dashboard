"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Info,
  Loader2,
  Save,
  Sliders,
  Users,
} from "lucide-react";
import { updateBusinessNameAction } from "@/app/actions/business";
import { Card } from "@/components/ui/BrandLogo";
import { CopyButton } from "@/components/ui/CopyButton";
import { StatusBadge } from "@/components/ui/StatusBadge";
import type { BusinessMemberSummary } from "@/lib/data/dashboard";
import { formatDateTime, formatRoleLabel, getInitials } from "@/lib/formatters";
import type { ClientSettingsRecord, JsonValue } from "@/types/database";

interface BusinessSettingsFormProps {
  clientId: string;
  initialBusinessName: string;
  whatsappPhoneNumberId: string | null;
  createdAt: string | null;
  canEdit: boolean;
  settings: ClientSettingsRecord | null;
  members: BusinessMemberSummary[];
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
            <div
              style={{ backgroundImage: "var(--cw-grad-brand)" }}
              className="flex h-9 w-9 items-center justify-center rounded-xl text-white shadow-xs"
            >
              <Building2 className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-[var(--cw-ink)]">
                Workspace Profile
              </h2>
              <p className="text-xs text-[var(--cw-muted)]">
                Display name and channel identity for this business
              </p>
            </div>
          </div>

          {!canEdit ? (
            <div
              role="note"
              className="mt-4 flex items-start gap-2.5 rounded-xl border border-blue-200/80 bg-blue-50/75 p-3.5 text-xs text-blue-950 dark:border-blue-400/25 dark:bg-blue-500/10 dark:text-blue-200"
            >
              <Info
                className="mt-0.5 h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400"
                aria-hidden="true"
              />
              <span>
                Your workspace role is read-only. Only business owners or admins
                can rename the workspace.
              </span>
            </div>
          ) : null}

          {feedback ? (
            <div
              role={feedback.type === "error" ? "alert" : "status"}
              className={`mt-4 flex items-start gap-2 rounded-xl border p-3.5 text-sm ${
                feedback.type === "error"
                  ? "border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-500/30 dark:bg-rose-950/40 dark:text-rose-200"
                  : "border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-200"
              }`}
            >
              {feedback.type === "error" ? (
                <AlertCircle
                  className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400"
                  aria-hidden="true"
                />
              ) : (
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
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
                className="block text-sm font-medium text-[var(--cw-ink)]"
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
                className="mt-1.5 min-h-11 w-full rounded-xl border border-[var(--cw-border-strong)] bg-[var(--cw-surface)] px-3.5 py-2.5 text-base text-[var(--cw-ink)] focus:border-[var(--cw-accent)] focus:outline-none disabled:bg-[var(--cw-surface-subtle)] disabled:text-[var(--cw-muted)] sm:text-sm"
              />
            </div>

            <dl className="divide-y divide-[var(--cw-border)] rounded-xl border border-[var(--cw-border)] bg-[var(--cw-surface-subtle)]/70 text-xs">
              <div className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                <dt className="font-semibold uppercase tracking-wider text-[var(--cw-muted)]">
                  Workspace ID
                </dt>
                <dd className="flex items-center gap-2">
                  <span className="font-mono font-medium text-[var(--cw-ink)]">
                    {clientId}
                  </span>
                  <CopyButton value={clientId} label="Copy Workspace ID" />
                </dd>
              </div>
              <div className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                <dt className="font-semibold uppercase tracking-wider text-[var(--cw-muted)]">
                  WhatsApp Channel
                </dt>
                <dd className="flex items-center gap-2">
                  <span className="font-mono text-[var(--cw-ink-secondary)]">
                    {whatsappPhoneNumberId || "Not connected"}
                  </span>
                  <Link
                    href="/whatsapp"
                    className="font-semibold text-blue-600 hover:underline dark:text-blue-400"
                  >
                    View
                  </Link>
                </dd>
              </div>
              <div className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                <dt className="font-semibold uppercase tracking-wider text-[var(--cw-muted)]">
                  Created
                </dt>
                <dd className="text-[var(--cw-ink-secondary)]">
                  {formatDateTime(createdAt)}
                </dd>
              </div>
            </dl>

            {canEdit ? (
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={isPending || businessName === initialBusinessName}
                  className="cw-btn-gradient inline-flex min-h-10 items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50"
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
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--cw-border)] bg-[var(--cw-surface-subtle)] text-[var(--cw-ink-secondary)]">
              <Sliders className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-[var(--cw-ink)]">
                Workspace Capabilities
              </h2>
              <p className="text-xs text-[var(--cw-muted)]">
                Active feature flags and configuration options
              </p>
            </div>
          </div>

          <div className="mt-5 space-y-5">
            <div>
              <h3 className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--cw-muted)]">
                Active Features
              </h3>
              {featureEntries.length === 0 ? (
                <p className="mt-2 rounded-xl border border-dashed border-[var(--cw-border-strong)] bg-[var(--cw-surface-subtle)]/55 px-3.5 py-3 text-xs text-[var(--cw-muted)]">
                  Using standard workspace defaults — no custom feature flags
                  set.
                </p>
              ) : (
                <ul className="mt-2 divide-y divide-[var(--cw-border)] rounded-xl border border-[var(--cw-border)] bg-[var(--cw-surface-subtle)]/65">
                  {featureEntries.map((entry) => (
                    <li
                      key={entry.key}
                      className="flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs"
                    >
                      <span className="font-mono text-[var(--cw-ink-secondary)]">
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
              <h3 className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--cw-muted)]">
                Additional Preferences
              </h3>
              {settingsEntries.length === 0 ? (
                <p className="mt-2 rounded-xl border border-dashed border-[var(--cw-border-strong)] bg-[var(--cw-surface-subtle)]/55 px-3.5 py-3 text-xs text-[var(--cw-muted)]">
                  No custom configuration keys defined for this workspace.
                </p>
              ) : (
                <dl className="mt-2 divide-y divide-[var(--cw-border)] rounded-xl border border-[var(--cw-border)] bg-[var(--cw-surface-subtle)]/65 text-xs">
                  {settingsEntries.map(([key, value]) => (
                    <div
                      key={key}
                      className="flex flex-col gap-1 px-3.5 py-2.5 sm:flex-row sm:justify-between"
                    >
                      <dt className="font-mono text-[var(--cw-muted)]">
                        {key}
                      </dt>
                      <dd className="break-all font-medium text-[var(--cw-ink)]">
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

      {/* Team Members */}
      <Card className="p-6">
        <div className="flex flex-col gap-2 border-b border-[var(--cw-border)] pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-blue-200/80 bg-blue-50 text-blue-700 dark:border-blue-400/25 dark:bg-blue-500/15 dark:text-blue-300">
              <Users className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-[var(--cw-ink)]">
                Team Members
              </h2>
              <p className="text-xs text-[var(--cw-muted)]">
                Owners and admins manage settings; staff members have read-only
                access
              </p>
            </div>
          </div>
          <StatusBadge
            label="Invites coming soon"
            tone="neutral"
            withIcon={false}
          />
        </div>

        {membersError ? (
          <p
            role="alert"
            className="mt-4 text-xs text-rose-700 dark:text-rose-300"
          >
            Could not load team memberships: {membersError}
          </p>
        ) : members.length === 0 ? (
          <p className="mt-4 text-xs text-[var(--cw-muted)]">
            No member records returned for this workspace.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <caption className="sr-only">
                Team members for {businessName}
              </caption>
              <thead>
                <tr className="border-b border-[var(--cw-border)] text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--cw-muted)]">
                  <th scope="col" className="py-2.5 pr-4">
                    Member
                  </th>
                  <th scope="col" className="px-4 py-2.5">
                    Role
                  </th>
                  <th scope="col" className="pl-4 py-2.5">
                    Joined
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--cw-border)]">
                {members.map((member) => (
                  <tr
                    key={member.id}
                    className="transition-colors hover:bg-[var(--cw-surface-subtle)]/55"
                  >
                    <td className="py-3 pr-4">
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[var(--cw-border)] bg-[var(--cw-surface-subtle)] font-sans text-[11px] font-semibold text-[var(--cw-ink-secondary)]">
                          {getInitials(formatRoleLabel(member.role))}
                        </span>
                        <span className="font-mono text-[var(--cw-ink)]">
                          {member.maskedUserId}
                        </span>
                        {member.isCurrentUser ? (
                          <span className="rounded-full border border-blue-200/80 bg-blue-50 px-2 py-0.5 font-sans text-[11px] font-semibold text-blue-700 dark:border-blue-400/25 dark:bg-blue-500/15 dark:text-blue-300">
                            You
                          </span>
                        ) : null}
                      </div>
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
                    <td className="pl-4 py-3 text-[var(--cw-muted)]">
                      {formatDateTime(member.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
