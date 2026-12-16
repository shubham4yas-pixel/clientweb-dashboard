"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { BrandLogo } from "@/components/ui/BrandLogo";
import type { WorkspaceMembership } from "@/lib/auth/workspace";
import { formatRoleLabel } from "@/lib/formatters";
import { DASHBOARD_NAV_ITEMS, NAV_GROUPS } from "./navigation";

interface SidebarNavProps {
  activeMembership: WorkspaceMembership | null;
  canViewPlatformLeads?: boolean;
  onNavigate?: () => void;
}

export function SidebarNav({
  activeMembership,
  canViewPlatformLeads = false,
  onNavigate,
}: SidebarNavProps) {
  const pathname = usePathname();
  const businessName =
    activeMembership?.client?.business_name?.trim() ||
    (activeMembership ? `Workspace (${activeMembership.clientId})` : "No Workspace");

  return (
    <div
      style={{ backgroundImage: "var(--cw-grad-navy-depth)" }}
      className="flex h-full flex-col text-slate-200"
    >
      <div className="flex h-16 shrink-0 items-center border-b border-white/10 px-5">
        <Link
          href="/overview"
          onClick={onNavigate}
          className="rounded-xl transition-opacity hover:opacity-90 focus-visible:outline-blue-400"
        >
          <BrandLogo variant="light" showSubtitle />
        </Link>
      </div>

      {activeMembership ? (
        <div className="mx-3 mt-4 rounded-xl border border-white/12 bg-white/[0.06] px-3.5 py-2.5 backdrop-blur-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium uppercase tracking-wider text-slate-300/80">
              Active Workspace
            </span>
            <span className="rounded-full border border-blue-400/25 bg-blue-400/15 px-2 py-0.5 text-[10px] font-semibold text-blue-200">
              {formatRoleLabel(activeMembership.role)}
            </span>
          </div>
          <p className="mt-1 truncate text-sm font-semibold text-white">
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
              (item) => !item.platformAdminOnly || canViewPlatformLeads,
            ).filter((item) => item.group === group);
            return (
              <div key={group}>
                <div className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400/85">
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
                          className={`group flex min-h-10 items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-all duration-150 ${
                            isActive
                              ? "cw-btn-gradient text-white shadow-md"
                              : "text-slate-300 hover:bg-white/[0.08] hover:text-white"
                          }`}
                        >
                          <Icon
                            className={`h-4 w-4 shrink-0 transition-colors ${
                              isActive
                                ? "text-white"
                                : "text-slate-400 group-hover:text-blue-200"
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

      <div className="shrink-0 border-t border-white/10 p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
        <div className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-400/15 text-emerald-300">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-xs font-medium text-slate-100">
              Isolated Workspace
            </p>
            <p className="truncate text-[11px] text-slate-400">
              Authenticated tenant access
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
