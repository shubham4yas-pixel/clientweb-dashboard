"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Bell,
  Building2,
  Check,
  ChevronDown,
  LogOut,
  Menu,
  Settings,
  Smartphone,
  UserCog,
} from "lucide-react";
import {
  signOutAction,
  switchActiveBusinessAction,
} from "@/app/actions/workspace";
import type { WorkspaceMembership } from "@/lib/auth/workspace";
import { formatRoleLabel, getInitials } from "@/lib/formatters";

interface TopNavbarProps {
  userEmail: string | null;
  activeMembership: WorkspaceMembership | null;
  memberships: WorkspaceMembership[];
  onOpenMobileMenu: () => void;
  mobileMenuOpen: boolean;
}

export function TopNavbar({
  userEmail,
  activeMembership,
  memberships,
  onOpenMobileMenu,
  mobileMenuOpen,
}: TopNavbarProps) {
  const router = useRouter();
  const [openMenu, setOpenMenu] = useState<
    "notifications" | "account" | "workspace" | null
  >(null);
  const [switchPending, startSwitchTransition] = useTransition();
  const [switchError, setSwitchError] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handlePointerDown(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpenMenu(null);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpenMenu(null);
      }
    }
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const businessName =
    activeMembership?.client?.business_name?.trim() ||
    (activeMembership ? activeMembership.clientId : "No Business Linked");

  const hasWhatsAppId = Boolean(
    activeMembership?.client?.whatsapp_phone_number_id?.trim(),
  );
  const hasInstructions = Boolean(
    activeMembership?.client?.ai_instructions?.trim(),
  );

  const notificationItems: Array<{
    id: string;
    title: string;
    detail: string;
    href: string;
    tone: "ok" | "pending";
  }> = [];

  if (activeMembership) {
    notificationItems.push({
      id: "whatsapp",
      title: hasWhatsAppId
        ? "WhatsApp Phone Number ID configured"
        : "WhatsApp number setup needed",
      detail: hasWhatsAppId
        ? `Linked ID: ${activeMembership.client?.whatsapp_phone_number_id}`
        : "Add a WhatsApp Cloud API phone number ID to activate channel diagnostics.",
      href: "/whatsapp",
      tone: hasWhatsAppId ? "ok" : "pending",
    });

    notificationItems.push({
      id: "assistant",
      title: hasInstructions
        ? "AI Assistant instructions active"
        : "AI instructions not yet configured",
      detail: hasInstructions
        ? "Business instructions are configured for this workspace."
        : "Set business instructions and fallback copy in AI Assistant.",
      href: "/ai-assistant",
      tone: hasInstructions ? "ok" : "pending",
    });
  }

  const pendingAttentionCount = notificationItems.filter(
    (item) => item.tone === "pending",
  ).length;

  function handleSelectWorkspace(clientId: string) {
    setSwitchError(null);
    startSwitchTransition(async () => {
      const result = await switchActiveBusinessAction(clientId);
      if (!result.ok) {
        setSwitchError(result.message);
        return;
      }
      setOpenMenu(null);
      router.refresh();
    });
  }

  const userInitials = getInitials(userEmail || "CW");

  return (
    <header
      ref={containerRef}
      className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-slate-200 bg-white/95 px-4 backdrop-blur-xs sm:px-6"
    >
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          aria-expanded={mobileMenuOpen}
          aria-controls="mobile-nav-drawer"
          className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 lg:hidden"
        >
          <Menu className="h-5 w-5" aria-hidden="true" />
        </button>

        <div className="relative min-w-0">
          {memberships.length > 1 ? (
            <>
              <button
                type="button"
                onClick={() =>
                  setOpenMenu((prev) =>
                    prev === "workspace" ? null : "workspace",
                  )
                }
                aria-expanded={openMenu === "workspace"}
                aria-haspopup="true"
                className="flex min-h-10 max-w-full items-center gap-2 rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-1.5 text-left transition-colors hover:border-slate-300 hover:bg-slate-100/70"
              >
                <Building2
                  className="h-4 w-4 shrink-0 text-blue-600"
                  aria-hidden="true"
                />
                <span className="truncate text-sm font-semibold text-slate-900">
                  {businessName}
                </span>
                {activeMembership ? (
                  <span className="hidden rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-700 sm:inline-block">
                    {formatRoleLabel(activeMembership.role)}
                  </span>
                ) : null}
                <ChevronDown
                  className="h-4 w-4 shrink-0 text-slate-500"
                  aria-hidden="true"
                />
              </button>

              {openMenu === "workspace" ? (
                <div className="absolute left-0 mt-2 w-72 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg">
                  <div className="px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Authorized Workspaces
                  </div>
                  {switchError ? (
                    <p
                      role="alert"
                      className="mx-2 mb-1 rounded-lg bg-rose-50 px-2.5 py-1.5 text-xs text-rose-800"
                    >
                      {switchError}
                    </p>
                  ) : null}
                  <div className="space-y-0.5">
                    {memberships.map((membership) => {
                      const isCurrent =
                        membership.clientId === activeMembership?.clientId;
                      const label =
                        membership.client?.business_name?.trim() ||
                        membership.clientId;
                      return (
                        <button
                          key={membership.membershipId}
                          type="button"
                          disabled={switchPending}
                          onClick={() =>
                            handleSelectWorkspace(membership.clientId)
                          }
                          className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-sm transition-colors ${
                            isCurrent
                              ? "bg-blue-50 text-blue-900"
                              : "text-slate-700 hover:bg-slate-50"
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="truncate font-medium">{label}</p>
                            <p className="truncate text-xs text-slate-500">
                              {formatRoleLabel(membership.role)} · ID:{" "}
                              {membership.clientId}
                            </p>
                          </div>
                          {isCurrent ? (
                            <Check
                              className="h-4 w-4 shrink-0 text-blue-600"
                              aria-hidden="true"
                            />
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : null}
            </>
          ) : (
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-700 sm:flex">
                <Building2 className="h-4 w-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="truncate text-sm font-semibold text-slate-900">
                    {businessName}
                  </span>
                  {activeMembership ? (
                    <span className="hidden rounded-full border border-blue-200 bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-800 sm:inline-block">
                      {formatRoleLabel(activeMembership.role)}
                    </span>
                  ) : null}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2">
        {/* Notification area */}
        <div className="relative">
          <button
            type="button"
            onClick={() =>
              setOpenMenu((prev) =>
                prev === "notifications" ? null : "notifications",
              )
            }
            aria-label={
              pendingAttentionCount > 0
                ? `Notifications (${pendingAttentionCount} setup items)`
                : "Notifications"
            }
            aria-expanded={openMenu === "notifications"}
            aria-haspopup="true"
            className="relative inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900"
          >
            <Bell className="h-4 w-4" aria-hidden="true" />
            {pendingAttentionCount > 0 ? (
              <span
                className="absolute right-2 top-2 h-2 w-2 rounded-full bg-blue-600 ring-2 ring-white"
                aria-hidden="true"
              />
            ) : null}
          </button>

          {openMenu === "notifications" ? (
            <div className="absolute right-0 mt-2 w-80 max-w-[calc(100dvw-2rem)] rounded-xl border border-slate-200 bg-white p-3 shadow-lg">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-700">
                  Workspace Status
                </span>
                <span className="text-[11px] text-slate-500">Live checks</span>
              </div>

              {notificationItems.length > 0 ? (
                <ul className="mt-2 space-y-2">
                  {notificationItems.map((item) => (
                    <li key={item.id}>
                      <Link
                        href={item.href}
                        onClick={() => setOpenMenu(null)}
                        className="block rounded-lg border border-slate-100 bg-slate-50/70 p-2.5 transition-colors hover:border-blue-200 hover:bg-blue-50/40"
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className={`h-2 w-2 shrink-0 rounded-full ${
                              item.tone === "ok"
                                ? "bg-emerald-600"
                                : "bg-amber-500"
                            }`}
                            aria-hidden="true"
                          />
                          <span className="text-xs font-semibold text-slate-900">
                            {item.title}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-slate-600">
                          {item.detail}
                        </p>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="py-6 text-center">
                  <Smartphone
                    className="mx-auto h-5 w-5 text-slate-400"
                    aria-hidden="true"
                  />
                  <p className="mt-2 text-xs font-medium text-slate-700">
                    No active alerts
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Workspace status notices will appear here once linked.
                  </p>
                </div>
              )}
            </div>
          ) : null}
        </div>

        {/* Account menu */}
        <div className="relative">
          <button
            type="button"
            onClick={() =>
              setOpenMenu((prev) => (prev === "account" ? null : "account"))
            }
            aria-expanded={openMenu === "account"}
            aria-haspopup="true"
            className="flex min-h-10 items-center gap-2.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-left transition-colors hover:bg-slate-50"
          >
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#0B1528] text-xs font-semibold text-white">
              {userInitials}
            </span>
            <span className="hidden max-w-44 truncate text-sm font-medium text-slate-800 md:block">
              {userEmail || "Account"}
            </span>
            <ChevronDown
              className="h-4 w-4 shrink-0 text-slate-500"
              aria-hidden="true"
            />
          </button>

          {openMenu === "account" ? (
            <div className="absolute right-0 mt-2 w-64 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg">
              <div className="border-b border-slate-100 px-3 py-2">
                <p className="truncate text-xs font-semibold text-slate-900">
                  {userEmail || "Signed in"}
                </p>
                <p className="mt-0.5 truncate text-xs text-slate-500">
                  {activeMembership
                    ? `${businessName} · ${formatRoleLabel(activeMembership.role)}`
                    : "No business assigned"}
                </p>
              </div>
              <div className="mt-1 space-y-0.5">
                <Link
                  href="/account-settings"
                  onClick={() => setOpenMenu(null)}
                  className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-slate-50 hover:text-slate-900"
                >
                  <UserCog
                    className="h-4 w-4 text-slate-500"
                    aria-hidden="true"
                  />
                  <span>Account Settings</span>
                </Link>
                <Link
                  href="/business-settings"
                  onClick={() => setOpenMenu(null)}
                  className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-slate-50 hover:text-slate-900"
                >
                  <Settings
                    className="h-4 w-4 text-slate-500"
                    aria-hidden="true"
                  />
                  <span>Business Settings</span>
                </Link>
              </div>
              <div className="mt-1 border-t border-slate-100 pt-1">
                <form action={signOutAction}>
                  <button
                    type="submit"
                    className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-medium text-rose-700 hover:bg-rose-50"
                  >
                    <LogOut className="h-4 w-4" aria-hidden="true" />
                    <span>Sign out</span>
                  </button>
                </form>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </header>
  );
}
