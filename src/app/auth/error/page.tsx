import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { BrandLogo } from "@/components/ui/BrandLogo";

export default function AuthErrorPage() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-slate-50 px-4 py-12">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-xs">
        <div className="mb-6 flex justify-center">
          <BrandLogo />
        </div>
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
          <AlertTriangle className="h-5 w-5" aria-hidden="true" />
        </div>
        <h1 className="mt-4 text-lg font-semibold text-slate-900">
          Authentication error
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          We could not complete your sign-in or verification request. Please try
          signing in again.
        </p>
        <Link
          href="/login"
          className="mt-6 inline-flex min-h-10 items-center justify-center rounded-xl bg-[#0B1528] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#172b4d]"
        >
          Return to sign in
        </Link>
      </div>
    </main>
  );
}
