"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Building2, LogOut, X } from "lucide-react";
import { signOutAction } from "@/app/actions/workspace";
import { ErrorBanner } from "@/components/ui/StateBlocks";
import type { WorkspaceContext } from "@/lib/auth/workspace";
import { maskUserId } from "@/lib/formatters";
import { SidebarNav } from "./SidebarNav";
import { TopNavbar } from "./TopNavbar";

interface DashboardShellProps {
  workspace: WorkspaceContext;
  children: ReactNode;
}

export function DashboardShell({ workspace, children }: DashboardShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (mobileOpen && !dialog.open) {
      dialog.showModal();
    } else if (!mobileOpen && dialog.open) {
      dialog.close();
    }
  }, [mobileOpen]);

  return (
    <div className="flex min-h-dvh bg-slate-50 text-slate-900">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-[#0B1528] focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-white focus:shadow-lg"
      >
        Skip to main content
      </a>

      {/* Desktop persistent sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-slate-800/80 bg-[#0B1528] lg:sticky lg:top-0 lg:block lg:h-dvh">
        <SidebarNav
          userEmail={workspace.user.email}
          activeMembership={workspace.activeMembership}
        />
      </aside>

      {/* Mobile navigation drawer using native modal <dialog> */}
      <dialog
        ref={dialogRef}
        id="mobile-nav-drawer"
        aria-label="Navigation drawer"
        onClose={() => setMobileOpen(false)}
        onClick={(event) => {
          if (event.target === dialogRef.current) {
            setMobileOpen(false);
          }
        }}
        className="m-0 h-dvh max-h-none w-72 max-w-[85dvw] bg-[#0B1528] p-0 text-white backdrop:bg-slate-950/60 backdrop:backdrop-blur-[1px] lg:hidden"
      >
        <div className="relative flex h-full flex-col">
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation menu"
            className="absolute right-3 top-3.5 z-10 inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-300 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
          <SidebarNav
            userEmail={workspace.user.email}
            activeMembership={workspace.activeMembership}
            onNavigate={() => setMobileOpen(false)}
          />
        </div>
      </dialog>

      <div className="flex min-w-0 flex-1 flex-col">
        <TopNavbar
          userEmail={workspace.user.email}
          activeMembership={workspace.activeMembership}
          memberships={workspace.memberships}
          onOpenMobileMenu={() => setMobileOpen(true)}
          mobileMenuOpen={mobileOpen}
        />

        <main
          id="main-content"
          className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8"
        >
          {workspace.membershipError ? (
            <div className="space-y-4">
              <ErrorBanner
                title="Unable to verify business membership"
                message={workspace.membershipError}
                action={
                  <form action={signOutAction}>
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-medium text-rose-900 hover:bg-rose-50"
                    >
                      <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Sign out</span>
                    </button>
                  </form>
                }
              />
            </div>
          ) : !workspace.activeMembership ? (
            <div className="mx-auto mt-10 max-w-lg rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-xs">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600">
                <Building2 className="h-6 w-6" aria-hidden="true" />
              </div>
              <h1 className="mt-4 text-lg font-semibold text-slate-900">
                No business workspace linked
              </h1>
              <p className="mt-2 text-sm text-slate-600">
                Your account (
                <span className="font-medium text-slate-800">
                  {workspace.user.email || maskUserId(workspace.user.id)}
                </span>
                ) is signed in, but no permitted membership was found in{" "}
                <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs text-slate-800">
                  business_users
                </code>
                .
              </p>
              <p className="mt-2 text-xs text-slate-500">
                Ask a workspace owner or administrator to grant your user ID
                access in Supabase.
              </p>
              <form action={signOutAction} className="mt-6">
                <button
                  type="submit"
                  className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-[#0B1528] px-4 py-2 text-sm font-medium text-white hover:bg-[#172b4d]"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  <span>Sign out</span>
                </button>
              </form>
            </div>
          ) : (
            children
          )}
        </main>
      </div>
    </div>
  );
}
