"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
} from "lucide-react";
import { clearActiveBusinessCookieAction } from "@/app/actions/workspace";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { sanitizeRelativePath } from "@/lib/security/redirect";

interface LoginFormProps {
  isSupabaseConfigured: boolean;
  nextPath: string;
  initialError?: string | null;
}

export function LoginForm({
  isSupabaseConfigured,
  nextPath,
  initialError = null,
}: LoginFormProps) {
  const router = useRouter();
  const [mode, setMode] = useState<"signin" | "reset">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(initialError);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  async function handleSignIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!isSupabaseConfigured) return;

    setErrorMessage(null);
    setStatusMessage(null);
    setSubmitting(true);

    try {
      const supabase = createBrowserSupabaseClient();
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) {
        setErrorMessage(error.message);
        return;
      }

      try {
        await clearActiveBusinessCookieAction();
      } catch {
        // Server-side workspace resolution also validates membership for any cookie.
      }

      const target = sanitizeRelativePath(nextPath, "/overview");
      router.replace(target);
      router.refresh();
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "Unable to sign in. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handlePasswordReset(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!isSupabaseConfigured) return;

    setErrorMessage(null);
    setStatusMessage(null);
    setSubmitting(true);

    try {
      const supabase = createBrowserSupabaseClient();
      const origin = window.location.origin;
      const { error } = await supabase.auth.resetPasswordForEmail(
        email.trim(),
        {
          redirectTo: `${origin}/auth/callback?next=/account-settings`,
        },
      );

      if (error) {
        setErrorMessage(error.message);
        return;
      }

      setStatusMessage(
        "If an account exists for that email, a password reset link has been sent.",
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "Unable to request password reset.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      {!isSupabaseConfigured ? (
        <div
          role="alert"
          className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950 dark:border-amber-400/30 dark:bg-amber-500/12 dark:text-amber-200"
        >
          <p className="font-semibold">Workspace connection unavailable</p>
          <p className="mt-1 text-xs leading-relaxed text-amber-900 dark:text-amber-200/85">
            Required authentication environment variables are missing or invalid.
            Check{" "}
            <code className="rounded bg-amber-100 px-1 py-0.5 font-mono dark:bg-amber-500/20">
              NEXT_PUBLIC_SUPABASE_URL
            </code>{" "}
            and{" "}
            <code className="rounded bg-amber-100 px-1 py-0.5 font-mono dark:bg-amber-500/20">
              NEXT_PUBLIC_SUPABASE_ANON_KEY
            </code>
            .
          </p>
        </div>
      ) : null}

      {errorMessage ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-900 dark:border-rose-500/30 dark:bg-rose-950/40 dark:text-rose-200"
        >
          <AlertCircle
            className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400"
            aria-hidden="true"
          />
          <span>{errorMessage}</span>
        </div>
      ) : null}

      {statusMessage ? (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-200"
        >
          <CheckCircle2
            className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
            aria-hidden="true"
          />
          <span>{statusMessage}</span>
        </div>
      ) : null}

      {mode === "signin" ? (
        <form onSubmit={handleSignIn} className="space-y-5">
          <div>
            <label
              htmlFor="email"
              className="block text-sm font-medium text-[var(--cw-ink)]"
            >
              Work email
            </label>
            <div className="relative mt-1.5">
              <Mail
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--cw-muted)]"
                aria-hidden="true"
              />
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="username"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                enterKeyHint="next"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@company.com"
                className="min-h-11 w-full rounded-xl border border-[var(--cw-border-strong)] bg-[var(--cw-surface)] py-2.5 pl-10 pr-3.5 text-base text-[var(--cw-ink)] placeholder:text-[var(--cw-muted)] focus:border-[var(--cw-accent)] focus:outline-none sm:text-sm"
              />
            </div>
          </div>

          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="password"
                className="block text-sm font-medium text-[var(--cw-ink)]"
              >
                Password
              </label>
              <button
                type="button"
                onClick={() => {
                  setMode("reset");
                  setErrorMessage(null);
                  setStatusMessage(null);
                }}
                className="shrink-0 text-xs font-medium text-blue-600 transition-colors hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
              >
                Forgot password?
              </button>
            </div>
            <div className="relative mt-1.5">
              <Lock
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--cw-muted)]"
                aria-hidden="true"
              />
              <input
                id="password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                enterKeyHint="done"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Enter your password"
                className="min-h-11 w-full rounded-xl border border-[var(--cw-border-strong)] bg-[var(--cw-surface)] py-2.5 pl-10 pr-11 text-base text-[var(--cw-ink)] placeholder:text-[var(--cw-muted)] focus:border-[var(--cw-accent)] focus:outline-none sm:text-sm"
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

          <button
            type="submit"
            disabled={submitting || !isSupabaseConfigured}
            className="cw-btn-gradient inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Signing in…</span>
              </>
            ) : (
              <span>Sign in to ClientWeb</span>
            )}
          </button>
        </form>
      ) : (
        <form onSubmit={handlePasswordReset} className="space-y-5">
          <div>
            <label
              htmlFor="reset-email"
              className="block text-sm font-medium text-[var(--cw-ink)]"
            >
              Account email
            </label>
            <p className="mt-1 text-xs text-[var(--cw-muted)]">
              We will send a secure password recovery link to your inbox.
            </p>
            <div className="relative mt-2">
              <Mail
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--cw-muted)]"
                aria-hidden="true"
              />
              <input
                id="reset-email"
                name="email"
                type="email"
                autoComplete="username"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@company.com"
                className="min-h-11 w-full rounded-xl border border-[var(--cw-border-strong)] bg-[var(--cw-surface)] py-2.5 pl-10 pr-3.5 text-base text-[var(--cw-ink)] placeholder:text-[var(--cw-muted)] focus:border-[var(--cw-accent)] focus:outline-none sm:text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting || !isSupabaseConfigured}
            className="cw-btn-gradient inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Sending reset link…</span>
              </>
            ) : (
              <span>Send reset link</span>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setMode("signin");
              setErrorMessage(null);
              setStatusMessage(null);
            }}
            className="w-full text-center text-xs font-medium text-[var(--cw-muted)] hover:text-[var(--cw-ink)]"
          >
            Back to sign in
          </button>
        </form>
      )}
    </div>
  );
}
