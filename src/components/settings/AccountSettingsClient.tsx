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
  ShieldCheck,
  UserCog,
} from "lucide-react";
import {
  signOutAction,
  switchActiveBusinessAction,
} from "@/app/actions/workspace";
import { Card } from "@/components/ui/BrandLogo";
import { CopyButton } from "@/components/ui/CopyButton";
import { StatusBadge } from "@/components/ui/StatusBadge";
import type {
  AuthenticatedUserSummary,
  WorkspaceMembership,
} from "@/lib/auth/workspace";
import { formatDateTime, formatRoleLabel, maskUserId } from "@/lib/formatters";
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
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#0B1528] text-blue-300">
                <UserCog className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Supabase Auth Account
                </h2>
                <p className="text-xs text-slate-500">
                  Authenticated user profile &amp; session metadata
                </p>
              </div>
            </div>
            <StatusBadge
              label={user.emailConfirmedAt ? "Verified" : "Pending Verification"}
              tone={user.emailConfirmedAt ? "success" : "warning"}
            />
          </div>

          <dl className="mt-5 divide-y divide-slate-100 rounded-xl border border-slate-200/80 bg-slate-50/50 text-xs">
            <div className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
              <dt className="font-medium uppercase tracking-wider text-slate-500">
                Email Address
              </dt>
              <dd className="font-medium text-slate-900">
                {user.email || "—"}
              </dd>
            </div>
            <div className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
              <dt className="font-medium uppercase tracking-wider text-slate-500">
                Auth User ID
              </dt>
              <dd className="flex items-center gap-2">
                <span className="truncate font-mono text-slate-800">
                  {maskUserId(user.id)}
                </span>
                <CopyButton value={user.id} label="Copy Supabase Auth User ID" />
              </dd>
            </div>
            <div className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
              <dt className="font-medium uppercase tracking-wider text-slate-500">
                Last Sign In
              </dt>
              <dd className="text-slate-700">
                {formatDateTime(user.lastSignInAt)}
              </dd>
            </div>
            <div className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
              <dt className="font-medium uppercase tracking-wider text-slate-500">
                Account Created
              </dt>
              <dd className="text-slate-700">
                {formatDateTime(user.createdAt)}
              </dd>
            </div>
          </dl>

          <div className="mt-5 flex items-center justify-between gap-3 border-t border-slate-100 pt-4">
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <ShieldCheck
                className="h-4 w-4 text-emerald-600"
                aria-hidden="true"
              />
              <span>RLS enforced via authenticated session</span>
            </div>
            <form action={signOutAction}>
              <button
                type="submit"
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-1.5 text-xs font-semibold text-rose-800 hover:bg-rose-100"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Sign out</span>
              </button>
            </form>
          </div>
        </Card>

        {/* Update password */}
        <Card className="p-6 lg:col-span-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
              <KeyRound className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Update Password
              </h2>
              <p className="text-xs text-slate-500">
                Managed securely through Supabase Auth
              </p>
            </div>
          </div>

          {passwordFeedback ? (
            <div
              role={passwordFeedback.type === "error" ? "alert" : "status"}
              className={`mt-4 flex items-start gap-2 rounded-xl border p-3 text-sm ${
                passwordFeedback.type === "error"
                  ? "border-rose-200 bg-rose-50 text-rose-900"
                  : "border-emerald-200 bg-emerald-50 text-emerald-900"
              }`}
            >
              {passwordFeedback.type === "error" ? (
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
              <span>{passwordFeedback.text}</span>
            </div>
          ) : null}

          <form onSubmit={handlePasswordSubmit} className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="new-password"
                className="block text-sm font-medium text-slate-800"
              >
                New password
              </label>
              <p
                id="new-password-hint"
                className="mt-0.5 text-xs text-slate-500"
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
                  className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 pr-11 text-base text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none sm:text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-pressed={showPassword}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-2 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800"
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
                className="block text-sm font-medium text-slate-800"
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
                className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none sm:text-sm"
              />
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="submit"
                disabled={updatingPassword}
                className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-[#0B1528] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#172b4d] disabled:cursor-not-allowed disabled:opacity-60"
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

      {/* Authorized Business Memberships */}
      <Card className="p-6">
        <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
            <Building2 className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Your Business Memberships
            </h2>
            <p className="text-xs text-slate-500">
              Authorized businesses resolved from{" "}
              <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[11px]">
                business_users
              </code>
            </p>
          </div>
        </div>

        {switchMessage ? (
          <p role="alert" className="mt-3 text-xs text-rose-700">
            {switchMessage}
          </p>
        ) : null}

        <ul className="mt-4 divide-y divide-slate-100">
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
                    <p className="text-sm font-semibold text-slate-900">
                      {businessTitle}
                    </p>
                    <StatusBadge
                      label={formatRoleLabel(membership.role)}
                      tone="info"
                      withIcon={false}
                    />
                    {isCurrent ? (
                      <StatusBadge label="Active Workspace" tone="success" />
                    ) : null}
                  </div>
                  <p className="mt-1 font-mono text-xs text-slate-500">
                    Business ID: {membership.clientId} · Joined{" "}
                    {formatDateTime(membership.joinedAt)}
                  </p>
                </div>
                {!isCurrent ? (
                  <button
                    type="button"
                    disabled={switching}
                    onClick={() => handleWorkspaceSwitch(membership.clientId)}
                    className="inline-flex min-h-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                  >
                    Switch to workspace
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
