"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  LogOut,
  Palette,
  ShieldCheck,
} from "lucide-react";
import {
  signOutAction,
  switchActiveBusinessAction,
} from "@/app/actions/workspace";
import { ThemeSelector } from "@/components/theme/ThemeSelector";
import { Card } from "@/components/ui/BrandLogo";
import { CopyButton } from "@/components/ui/CopyButton";
import { StatusBadge } from "@/components/ui/StatusBadge";
import type {
  AuthenticatedUserSummary,
  WorkspaceMembership,
} from "@/lib/auth/workspace";
import {
  formatDateTime,
  formatRoleLabel,
  getInitials,
  maskUserId,
} from "@/lib/formatters";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";

interface AccountSettingsClientProps {
  user: AuthenticatedUserSummary;
  memberships: WorkspaceMembership[];
  activeClientId: string | null;
}

export function AccountSettingsClient({
  user,
  memberships,
  activeClientId,
}: AccountSettingsClientProps) {
  const router = useRouter();
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [updatingPassword, setUpdatingPassword] = useState(false);
  const [passwordFeedback, setPasswordFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [switching, startSwitchTransition] = useTransition();
  const [switchMessage, setSwitchMessage] = useState<string | null>(null);

  const meetsMinLength = newPassword.length >= 8;
  const passwordsMatch =
    confirmPassword.length > 0 && newPassword === confirmPassword;

  async function handlePasswordSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPasswordFeedback(null);

    if (newPassword.length < 8) {
      setPasswordFeedback({
        type: "error",
        text: "Password must be at least 8 characters long.",
      });
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordFeedback({
        type: "error",
        text: "Passwords do not match.",
      });
      return;
    }

    setUpdatingPassword(true);
    try {
      const supabase = createBrowserSupabaseClient();
      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (error) {
        setPasswordFeedback({ type: "error", text: error.message });
        return;
      }

      setNewPassword("");
      setConfirmPassword("");
      setPasswordFeedback({
        type: "success",
        text: "Password updated successfully.",
      });
    } catch (err) {
      setPasswordFeedback({
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : "Unable to update password.",
      });
    } finally {
      setUpdatingPassword(false);
    }
  }

  function handleWorkspaceSwitch(clientId: string) {
    setSwitchMessage(null);
    startSwitchTransition(async () => {
      const result = await switchActiveBusinessAction(clientId);
      if (!result.ok) {
        setSwitchMessage(result.message);
        return;
      }
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Account identity */}
        <Card className="p-6 lg:col-span-6">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <span
                style={{ backgroundImage: "var(--cw-grad-brand)" }}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-semibold text-white shadow-xs"
                aria-hidden="true"
              >
                {getInitials(user.displayName)}
              </span>
              <div>
                <h2 className="text-base font-semibold text-[var(--cw-ink)]">
                  {user.displayName}
                </h2>
                <p className="text-xs text-[var(--cw-muted)]">
                  {user.email || "Signed-in account"}
                </p>
              </div>
            </div>
            <StatusBadge
              label={user.emailConfirmedAt ? "Verified" : "Pending Verification"}
              tone={user.emailConfirmedAt ? "success" : "warning"}
            />
          </div>

          <dl className="mt-5 divide-y divide-[var(--cw-border)] rounded-xl border border-[var(--cw-border)] bg-[var(--cw-surface-subtle)]/70 text-xs">
            <div className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
              <dt className="font-semibold uppercase tracking-wider text-[var(--cw-muted)]">
                Display Name
              </dt>
              <dd className="font-medium text-[var(--cw-ink)]">
                {user.displayName}
              </dd>
            </div>
            <div className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
              <dt className="font-semibold uppercase tracking-wider text-[var(--cw-muted)]">
                Email Address
              </dt>
              <dd className="font-medium text-[var(--cw-ink)]">
                {user.email || "—"}
              </dd>
            </div>
            <div className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
              <dt className="font-semibold uppercase tracking-wider text-[var(--cw-muted)]">
                Account ID
              </dt>
              <dd className="flex items-center gap-2">
                <span className="truncate font-mono text-[var(--cw-ink-secondary)]">
                  {maskUserId(user.id)}
                </span>
                <CopyButton value={user.id} label="Copy Account User ID" />
              </dd>
            </div>
            <div className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
              <dt className="font-semibold uppercase tracking-wider text-[var(--cw-muted)]">
                Last Sign In
              </dt>
              <dd className="text-[var(--cw-ink-secondary)]">
                {formatDateTime(user.lastSignInAt)}
              </dd>
            </div>
            <div className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
              <dt className="font-semibold uppercase tracking-wider text-[var(--cw-muted)]">
                Account Created
              </dt>
              <dd className="text-[var(--cw-ink-secondary)]">
                {formatDateTime(user.createdAt)}
              </dd>
            </div>
          </dl>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--cw-border)] pt-4">
            <div className="flex items-center gap-2 text-xs text-[var(--cw-muted)]">
              <ShieldCheck
                className="h-4 w-4 text-emerald-600 dark:text-emerald-400"
                aria-hidden="true"
              />
              <span>Protected session</span>
            </div>
            <form action={signOutAction}>
              <button
                type="submit"
                className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-1.5 text-xs font-semibold text-rose-800 transition-colors hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/12 dark:text-rose-300 dark:hover:bg-rose-500/20"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Sign Out</span>
              </button>
            </form>
          </div>
        </Card>

        {/* Update password */}
        <Card className="p-6 lg:col-span-6">
          <div className="flex items-center gap-2.5">
            <div
              style={{ backgroundImage: "var(--cw-grad-accent)" }}
              className="flex h-9 w-9 items-center justify-center rounded-xl text-white shadow-xs"
            >
              <KeyRound className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-[var(--cw-ink)]">
                Password &amp; Security
              </h2>
              <p className="text-xs text-[var(--cw-muted)]">
                Update your sign-in password anytime
              </p>
            </div>
          </div>

          {passwordFeedback ? (
            <div
              role={passwordFeedback.type === "error" ? "alert" : "status"}
              className={`mt-4 flex items-start gap-2 rounded-xl border p-3.5 text-sm ${
                passwordFeedback.type === "error"
                  ? "border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-500/30 dark:bg-rose-950/40 dark:text-rose-200"
                  : "border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-200"
              }`}
            >
              {passwordFeedback.type === "error" ? (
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
              <span>{passwordFeedback.text}</span>
            </div>
          ) : null}

          <form onSubmit={handlePasswordSubmit} className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="new-password"
                className="block text-sm font-medium text-[var(--cw-ink)]"
              >
                New password
              </label>
              <p
                id="new-password-hint"
                className="mt-0.5 text-xs text-[var(--cw-muted)]"
              >
                Minimum 8 characters.
              </p>
              <div className="relative mt-1.5">
                <input
                  id="new-password"
                  name="new_password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  minLength={8}
                  required
                  aria-describedby="new-password-hint"
                  value={newPassword}
                  onChange={(event) => setNewPassword(event.target.value)}
                  placeholder="Enter new password"
                  className="min-h-11 w-full rounded-xl border border-[var(--cw-border-strong)] bg-[var(--cw-surface)] px-3.5 py-2.5 pr-11 text-base text-[var(--cw-ink)] placeholder:text-[var(--cw-muted)] focus:border-[var(--cw-accent)] focus:outline-none sm:text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-pressed={showPassword}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-2 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-[var(--cw-muted)] hover:bg-[var(--cw-surface-subtle)] hover:text-[var(--cw-ink)]"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="confirm-password"
                className="block text-sm font-medium text-[var(--cw-ink)]"
              >
                Confirm new password
              </label>
              <input
                id="confirm-password"
                name="confirm_password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                minLength={8}
                required
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                placeholder="Re-enter new password"
                className="mt-1.5 min-h-11 w-full rounded-xl border border-[var(--cw-border-strong)] bg-[var(--cw-surface)] px-3.5 py-2.5 text-base text-[var(--cw-ink)] placeholder:text-[var(--cw-muted)] focus:border-[var(--cw-accent)] focus:outline-none sm:text-sm"
              />
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--cw-muted)]">
              <span
                className={`inline-flex items-center gap-1 ${
                  meetsMinLength
                    ? "font-medium text-emerald-600 dark:text-emerald-400"
                    : ""
                }`}
              >
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                8+ characters
              </span>
              <span
                className={`inline-flex items-center gap-1 ${
                  passwordsMatch
                    ? "font-medium text-emerald-600 dark:text-emerald-400"
                    : ""
                }`}
              >
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                Passwords match
              </span>
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="submit"
                disabled={updatingPassword}
                className="cw-btn-gradient inline-flex min-h-10 items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60"
              >
                {updatingPassword ? (
                  <>
                    <Loader2
                      className="h-4 w-4 animate-spin"
                      aria-hidden="true"
                    />
                    <span>Updating…</span>
                  </>
                ) : (
                  <span>Update Password</span>
                )}
              </button>
            </div>
          </form>
        </Card>
      </div>

      {/* Appearance & Theme */}
      <Card className="p-6">
        <div className="flex items-center gap-2.5 border-b border-[var(--cw-border)] pb-4">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-indigo-200/80 bg-indigo-50 text-indigo-700 dark:border-indigo-400/25 dark:bg-indigo-500/15 dark:text-indigo-300">
            <Palette className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-[var(--cw-ink)]">
              Appearance &amp; Theme
            </h2>
            <p className="text-xs text-[var(--cw-muted)]">
              Choose Light, Dark, or Automatic to follow your operating system
              setting
            </p>
          </div>
        </div>

        <div className="mt-5">
          <ThemeSelector variant="cards" />
        </div>
      </Card>

      {/* Authorized Business Memberships */}
      <Card className="p-6">
        <div className="flex items-center gap-2.5 border-b border-[var(--cw-border)] pb-4">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--cw-border)] bg-[var(--cw-surface-subtle)] text-[var(--cw-ink-secondary)]">
            <Building2 className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-[var(--cw-ink)]">
              Your Workspaces
            </h2>
            <p className="text-xs text-[var(--cw-muted)]">
              Businesses linked to your account and your role in each
            </p>
          </div>
        </div>

        {switchMessage ? (
          <p
            role="alert"
            className="mt-3 text-xs text-rose-700 dark:text-rose-300"
          >
            {switchMessage}
          </p>
        ) : null}

        <ul className="mt-4 divide-y divide-[var(--cw-border)]">
          {memberships.map((membership) => {
            const isCurrent = membership.clientId === activeClientId;
            const businessTitle =
              membership.client?.business_name?.trim() || membership.clientId;
            return (
              <li
                key={membership.membershipId}
                className="flex flex-col gap-3 py-3.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold text-[var(--cw-ink)]">
                      {businessTitle}
                    </p>
                    <StatusBadge
                      label={formatRoleLabel(membership.role)}
                      tone="info"
                      withIcon={false}
                    />
                    {isCurrent ? (
                      <StatusBadge label="Active" tone="success" />
                    ) : null}
                  </div>
                  <p className="mt-1 font-mono text-xs text-[var(--cw-muted)]">
                    Workspace ID: {membership.clientId} · Joined{" "}
                    {formatDateTime(membership.joinedAt)}
                  </p>
                </div>
                {!isCurrent ? (
                  <button
                    type="button"
                    disabled={switching}
                    onClick={() => handleWorkspaceSwitch(membership.clientId)}
                    className="inline-flex min-h-9 shrink-0 items-center justify-center rounded-xl border border-[var(--cw-border)] bg-[var(--cw-surface)] px-3.5 py-1.5 text-xs font-medium text-[var(--cw-ink-secondary)] transition-colors hover:bg-[var(--cw-surface-subtle)] hover:text-[var(--cw-ink)] disabled:opacity-60"
                  >
                    Switch workspace
                  </button>
                ) : null}
              </li>
            );
          })}
        </ul>
      </Card>
    </div>
  );
}
