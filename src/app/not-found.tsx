import Link from "next/link";
import { BrandLogo } from "@/components/ui/BrandLogo";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-slate-50 px-4 py-12">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-xs">
        <div className="mb-6 flex justify-center">
          <BrandLogo />
        </div>
        <p className="font-mono text-xs font-semibold uppercase tracking-wider text-blue-600">
          404 · Not Found
        </p>
        <h1 className="mt-2 text-xl font-semibold text-slate-900">
          Page not found
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          The requested ClientWeb page does not exist or may have moved.
        </p>
        <Link
          href="/overview"
          className="mt-6 inline-flex min-h-10 items-center justify-center rounded-xl bg-[#0B1528] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#172b4d]"
        >
          Back to Overview
        </Link>
      </div>
    </main>
  );
}
