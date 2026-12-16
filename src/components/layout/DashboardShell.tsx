"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { Building2, LogOut, X } from "lucide-react";
import { signOutAction } from "@/app/actions/workspace";
import { ErrorBanner } from "@/components/ui/StateBlocks";
import type { WorkspaceContext } from "@/lib/auth/workspace";
import { SidebarNav } from "./SidebarNav";
import { TopNavbar } from "./TopNavbar";

interface DashboardShellProps {
  workspace: WorkspaceContext;
  canViewPlatformLeads?: boolean;
  children: ReactNode;
}

export function DashboardShell({
  workspace,
  canViewPlatformLeads = false,
  children,
}: DashboardShellProps) {
  const pathname = usePathname();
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
    <div className="flex min-h-dvh bg-[var(--cw-canvas)] text-[var(--cw-ink)] transition-colors duration-150">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-[#0B1528] focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-white focus:shadow-lg"
      >
        Skip to main content
      </a>

      {/* Desktop persistent sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-white/10 lg:sticky lg:top-0 lg:block lg:h-dvh">
        <SidebarNav
          activeMembership={workspace.activeMembership}
          canViewPlatformLeads={canViewPlatformLeads}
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
        className="cw-drawer-left m-0 h-dvh max-h-none w-72 max-w-[85dvw] bg-[#0B1528] p-0 text-white lg:hidden"
      >
        <div className="relative flex h-full flex-col">
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation menu"
            className="absolute right-3 top-3.5 z-10 inline-flex h-9 w-9 items-center justify-center rounded-xl text-slate-300 transition-colors hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
          <SidebarNav
            activeMembership={workspace.activeMembership}
            canViewPlatformLeads={canViewPlatformLeads}
            onNavigate={() => setMobileOpen(false)}
          />
        </div>
      </dialog>

      <div className="flex min-w-0 flex-1 flex-col">
        <TopNavbar
          user={workspace.user}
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
            <div className="cw-page-enter space-y-4">
              <ErrorBanner
                title="Unable to verify workspace membership"
                message={workspace.membershipError}
                action={
                  <form action={signOutAction}>
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-rose-300 bg-white px-3 py-1.5 text-xs font-medium text-rose-900 hover:bg-rose-50 dark:border-rose-500/40 dark:bg-rose-950/60 dark:text-rose-100"
                    >
                      <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Sign out</span>
                    </button>
                  </form>
                }
              />
            </div>
          ) : !workspace.activeMembership ? (
            <div className="cw-card cw-page-enter mx-auto mt-10 max-w-lg p-8 text-center">
              <div
                style={{ backgroundImage: "var(--cw-grad-hero-wash)" }}
                className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--cw-border)] bg-[var(--cw-surface-subtle)] text-blue-600 dark:text-blue-400"
              >
                <Building2 className="h-6 w-6" aria-hidden="true" />
              </div>
              <h1 className="mt-4 text-lg font-semibold text-[var(--cw-ink)]">
                No workspace assigned yet
              </h1>
              <p className="mt-2 text-sm text-[var(--cw-muted)]">
                You are signed in as{" "}
                <span className="font-medium text-[var(--cw-ink)]">
                  {workspace.user.displayName}
                </span>
                {workspace.user.email ? ` (${workspace.user.email})` : ""}, but
                your account is not linked to an active business workspace yet.
              </p>
              <p className="mt-2 text-xs text-[var(--cw-muted)]">
                Ask your workspace owner or administrator to grant your account
                access.
              </p>
              <form action={signOutAction} className="mt-6">
                <button
                  type="submit"
                  className="cw-btn-gradient inline-flex min-h-10 items-center gap-2 rounded-xl px-5 py-2 text-sm font-medium"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  <span>Sign Out</span>
                </button>
              </form>
            </div>
          ) : (
            <div key={pathname} className="cw-page-enter">
              {children}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
