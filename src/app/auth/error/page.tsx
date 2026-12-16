import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { BrandLogo } from "@/components/ui/BrandLogo";

export default function AuthErrorPage() {
  return (
    <main
      style={{ backgroundImage: "var(--cw-grad-hero-wash)" }}
      className="flex min-h-dvh flex-col items-center justify-center bg-[var(--cw-canvas)] px-4 py-12"
    >
      <div className="cw-card cw-page-enter w-full max-w-md p-8 text-center">
        <div className="mb-6 flex justify-center">
          <BrandLogo />
        </div>
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400">
          <AlertTriangle className="h-5 w-5" aria-hidden="true" />
        </div>
        <h1 className="mt-4 text-lg font-semibold text-[var(--cw-ink)]">
          Sign-in verification failed
        </h1>
        <p className="mt-2 text-sm text-[var(--cw-muted)]">
          We could not complete your sign-in or verification request. Please try
          signing in again.
        </p>
        <Link
          href="/login"
          className="cw-btn-gradient mt-6 inline-flex min-h-10 items-center justify-center rounded-xl px-5 py-2.5 text-sm font-medium"
        >
          Return to sign in
        </Link>
      </div>
    </main>
  );
}
