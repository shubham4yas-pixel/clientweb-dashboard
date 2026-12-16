import Link from "next/link";
import { BrandLogo } from "@/components/ui/BrandLogo";

export default function NotFound() {
  return (
    <main
      style={{ backgroundImage: "var(--cw-grad-hero-wash)" }}
      className="flex min-h-dvh flex-col items-center justify-center bg-[var(--cw-canvas)] px-4 py-12"
    >
      <div className="cw-card cw-page-enter w-full max-w-md p-8 text-center">
        <div className="mb-6 flex justify-center">
          <BrandLogo />
        </div>
        <p className="font-mono text-xs font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
          404 · Not Found
        </p>
        <h1 className="mt-2 text-xl font-semibold text-[var(--cw-ink)]">
          Page not found
        </h1>
        <p className="mt-2 text-sm text-[var(--cw-muted)]">
          The requested ClientWeb page does not exist or may have moved.
        </p>
        <Link
          href="/overview"
          className="cw-btn-gradient mt-6 inline-flex min-h-10 items-center justify-center rounded-xl px-5 py-2.5 text-sm font-medium"
        >
          Back to Overview
        </Link>
      </div>
    </main>
  );
}
