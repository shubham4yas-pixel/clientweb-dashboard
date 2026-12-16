"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut } from "lucide-react";
import { signOutAction } from "@/app/actions/workspace";
import { BrandLogo } from "@/components/ui/BrandLogo";
import type { WorkspaceMembership } from "@/lib/auth/workspace";
import { formatRoleLabel } from "@/lib/formatters";
import { DASHBOARD_NAV_ITEMS, NAV_GROUPS } from "./navigation";

interface SidebarNavProps {
  userEmail: string | null;
  activeMembership: WorkspaceMembership | null;
  onNavigate?: () => void;
}

export function SidebarNav({
  userEmail,
  activeMembership,
  onNavigate,
}: SidebarNavProps) {
  const pathname = usePathname();
  const businessName =
    activeMembership?.client?.business_name?.trim() ||
    (activeMembership ? `Business (${activeMembership.clientId})` : "No Workspace");

  return (
    <div className="flex h-full flex-col bg-[#0B1528] text-slate-200">
      <div className="flex h-16 shrink-0 items-center border-b border-slate-800/80 px-5">
        <Link
          href="/overview"
          onClick={onNavigate}
          className="rounded-lg focus-visible:outline-blue-400"
        >
          <BrandLogo variant="light" />
        </Link>
      </div>

      {activeMembership ? (
        <div className="mx-3 mt-4 rounded-xl border border-slate-800/90 bg-[#0F1E38]/90 px-3.5 py-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
              Active Workspace
            </span>
            <span className="rounded-full bg-blue-500/15 px-2 py-0.5 text-[10px] font-semibold text-blue-300">
              {formatRoleLabel(activeMembership.role)}
            </span>
          </div>
          <p className="mt-1 truncate text-sm font-medium text-white">
            {businessName}
          </p>
        </div>
      ) : null}

      <nav
        aria-label="Primary"
        className="scroll-contain scroll-thin flex-1 overflow-y-auto px-3 py-4"
      >
        <div className="space-y-5">
          {NAV_GROUPS.map((group) => {
            const items = DASHBOARD_NAV_ITEMS.filter(
              (item) => item.group === group,
            );
            return (
              <div key={group}>
                <div className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  {group}
                </div>
                <ul className="space-y-1">
                  {items.map((item) => {
                    const isActive =
                      pathname === item.href ||
                      pathname.startsWith(`${item.href}/`);
                    const Icon = item.icon;
                    return (
                      <li key={item.href}>
                        <Link
                          href={item.href}
                          onClick={onNavigate}
                          aria-current={isActive ? "page" : undefined}
                          className={`group flex min-h-10 items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                            isActive
                              ? "bg-blue-600 text-white shadow-xs"
                              : "text-slate-300 hover:bg-slate-800/75 hover:text-white"
                          }`}
                        >
                          <Icon
                            className={`h-4 w-4 shrink-0 ${
                              isActive
                                ? "text-white"
                                : "text-slate-400 group-hover:text-slate-200"
                            }`}
                            aria-hidden="true"
                          />
                          <span className="truncate">{item.label}</span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </div>
      </nav>

      <div className="shrink-0 border-t border-slate-800/80 p-3">
        <div className="flex items-center justify-between gap-2 rounded-lg bg-slate-900/60 px-3 py-2.5">
          <div className="min-w-0">
            <p className="truncate text-xs font-medium text-slate-200">
              {userEmail || "Authenticated user"}
            </p>
            <p className="text-[11px] text-slate-400">Supabase Auth Session</p>
          </div>
          <form action={signOutAction}>
            <button
              type="submit"
              aria-label="Sign out"
              title="Sign out"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-800 hover:text-white"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
