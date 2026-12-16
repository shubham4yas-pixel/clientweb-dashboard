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
import { ThemeSelector } from "@/components/theme/ThemeSelector";
import { StatusBadge } from "@/components/ui/StatusBadge";
import type {
  AuthenticatedUserSummary,
  WorkspaceMembership,
} from "@/lib/auth/workspace";
import { formatRoleLabel, getInitials } from "@/lib/formatters";

interface TopNavbarProps {
  user: AuthenticatedUserSummary;
  activeMembership: WorkspaceMembership | null;
  memberships: WorkspaceMembership[];
  onOpenMobileMenu: () => void;
  mobileMenuOpen: boolean;
}

export function TopNavbar({
  user,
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
  const accountTriggerRef = useRef<HTMLButtonElement>(null);
  const notificationTriggerRef = useRef<HTMLButtonElement>(null);
  const workspaceTriggerRef = useRef<HTMLButtonElement>(null);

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
        setOpenMenu((prev) => {
          if (prev === "account") accountTriggerRef.current?.focus();
          if (prev === "notifications") notificationTriggerRef.current?.focus();
          if (prev === "workspace") workspaceTriggerRef.current?.focus();
          return null;
        });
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
  const hasInstructions = Boolean(activeMembership?.client?.hasAiInstructions);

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
        ? "WhatsApp channel connected"
        : "WhatsApp channel setup needed",
      detail: hasWhatsAppId
        ? `Phone Number ID: ${activeMembership.client?.whatsapp_phone_number_id}`
        : "Review the connection guide to link a WhatsApp Business number.",
      href: "/whatsapp",
      tone: hasWhatsAppId ? "ok" : "pending",
    });

    notificationItems.push({
      id: "assistant",
      title: hasInstructions
        ? "AI Assistant instructions active"
        : "AI instructions not set yet",
      detail: hasInstructions
        ? "Your assistant has active guidance for incoming customer chats."
        : "Add business instructions and a fallback response in AI Assistant.",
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

  const displayName = user.displayName;
  const userInitials = getInitials(displayName);
  const roleLabel = activeMembership
    ? formatRoleLabel(activeMembership.role)
    : null;

  return (
    <header
      ref={containerRef}
      className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-[var(--cw-border)] bg-[var(--cw-surface)]/92 px-4 backdrop-blur-md transition-colors duration-150 sm:px-6"
    >
      <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          aria-expanded={mobileMenuOpen}
          aria-controls="mobile-nav-drawer"
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--cw-border)] bg-[var(--cw-surface)] text-[var(--cw-ink-secondary)] transition-colors hover:bg-[var(--cw-surface-subtle)] hover:text-[var(--cw-ink)] lg:hidden"
        >
          <Menu className="h-5 w-5" aria-hidden="true" />
        </button>

        <div className="relative min-w-0">
          {memberships.length > 1 ? (
            <>
              <button
                ref={workspaceTriggerRef}
                type="button"
                onClick={() =>
                  setOpenMenu((prev) =>
                    prev === "workspace" ? null : "workspace",
                  )
                }
                aria-expanded={openMenu === "workspace"}
                aria-haspopup="true"
                className="flex min-h-10 max-w-full items-center gap-2 rounded-xl border border-[var(--cw-border)] bg-[var(--cw-surface-subtle)]/75 px-3 py-1.5 text-left transition-all duration-150 hover:border-[var(--cw-border-strong)] hover:bg-[var(--cw-surface-subtle)]"
              >
                <span
                  style={{ backgroundImage: "var(--cw-grad-accent)" }}
                  className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-white"
                  aria-hidden="true"
                >
                  <Building2 className="h-3.5 w-3.5" />
                </span>
                <span className="truncate text-sm font-semibold text-[var(--cw-ink)]">
                  {businessName}
                </span>
                {roleLabel ? (
                  <span className="hidden rounded-full border border-blue-200/80 bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-700 sm:inline-block dark:border-blue-400/25 dark:bg-blue-500/15 dark:text-blue-300">
                    {roleLabel}
                  </span>
                ) : null}
                <ChevronDown
                  className={`h-4 w-4 shrink-0 text-[var(--cw-muted)] transition-transform duration-150 ${
                    openMenu === "workspace" ? "rotate-180" : ""
                  }`}
                  aria-hidden="true"
                />
              </button>

              {openMenu === "workspace" ? (
                <div
                  style={{ boxShadow: "var(--cw-shadow-popover)" }}
                  className="cw-popover-enter-left fixed left-4 right-4 top-16 z-40 rounded-2xl border border-[var(--cw-border)] bg-[var(--cw-surface-elevated)] p-2 sm:absolute sm:left-0 sm:right-auto sm:top-full sm:mt-2 sm:w-76"
                >
                  <div className="px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--cw-muted)]">
                    Switch Workspace
                  </div>
                  {switchError ? (
                    <p
                      role="alert"
                      className="mx-2 mb-1.5 rounded-xl bg-rose-50 px-2.5 py-1.5 text-xs text-rose-800 dark:bg-rose-950/50 dark:text-rose-200"
                    >
                      {switchError}
                    </p>
                  ) : null}
                  <div className="space-y-1">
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
                          className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-sm transition-colors ${
                            isCurrent
                              ? "bg-blue-50 text-blue-900 dark:bg-blue-500/15 dark:text-blue-200"
                              : "text-[var(--cw-ink-secondary)] hover:bg-[var(--cw-surface-subtle)] hover:text-[var(--cw-ink)]"
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="truncate font-semibold">{label}</p>
                            <p className="truncate text-xs text-[var(--cw-muted)]">
                              {formatRoleLabel(membership.role)} ·{" "}
                              {membership.clientId}
                            </p>
                          </div>
                          {isCurrent ? (
                            <Check
                              className="h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400"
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
              <div
                style={{ backgroundImage: "var(--cw-grad-hero-wash)" }}
                className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[var(--cw-border)] bg-[var(--cw-surface-subtle)] text-blue-600 sm:flex dark:text-blue-400"
              >
                <Building2 className="h-4 w-4" aria-hidden="true" />
              </div>
              <div className="flex min-w-0 items-center gap-2">
                <span className="truncate text-sm font-semibold text-[var(--cw-ink)]">
                  {businessName}
                </span>
                {roleLabel ? (
                  <StatusBadge
                    label={roleLabel}
                    tone="info"
                    withIcon={false}
                    className="hidden sm:inline-flex"
                  />
                ) : null}
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        {/* Notifications popover */}
        <div className="relative">
          <button
            ref={notificationTriggerRef}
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
            className="relative inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--cw-border)] bg-[var(--cw-surface)] text-[var(--cw-ink-secondary)] transition-all duration-150 hover:border-[var(--cw-border-strong)] hover:bg-[var(--cw-surface-subtle)] hover:text-[var(--cw-ink)]"
          >
            <Bell className="h-4 w-4" aria-hidden="true" />
            {pendingAttentionCount > 0 ? (
              <span
                className="absolute right-2 top-2 h-2 w-2 rounded-full bg-blue-600 ring-2 ring-[var(--cw-surface)] dark:bg-blue-400"
                aria-hidden="true"
              />
            ) : null}
          </button>

          {openMenu === "notifications" ? (
            <div
              style={{ boxShadow: "var(--cw-shadow-popover)" }}
              className="cw-popover-enter fixed left-4 right-4 top-16 z-40 rounded-2xl border border-[var(--cw-border)] bg-[var(--cw-surface-elevated)] p-3.5 sm:absolute sm:left-auto sm:right-0 sm:top-full sm:mt-2 sm:w-80"
            >
              <div className="flex items-center justify-between border-b border-[var(--cw-border)] pb-2.5">
                <span className="text-xs font-semibold uppercase tracking-wider text-[var(--cw-ink)]">
                  Workspace Health
                </span>
                <span className="text-[11px] font-medium text-[var(--cw-muted)]">
                  Live status
                </span>
              </div>

              {notificationItems.length > 0 ? (
                <ul className="mt-2.5 space-y-2">
                  {notificationItems.map((item) => (
                    <li key={item.id}>
                      <Link
                        href={item.href}
                        onClick={() => setOpenMenu(null)}
                        className="block rounded-xl border border-[var(--cw-border)] bg-[var(--cw-surface-subtle)]/70 p-2.5 transition-colors hover:border-blue-400/50 hover:bg-blue-50/50 dark:hover:bg-blue-500/10"
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className={`h-2 w-2 shrink-0 rounded-full ${
                              item.tone === "ok"
                                ? "bg-emerald-500"
                                : "bg-amber-500"
                            }`}
                            aria-hidden="true"
                          />
                          <span className="text-xs font-semibold text-[var(--cw-ink)]">
                            {item.title}
                          </span>
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-[var(--cw-muted)]">
                          {item.detail}
                        </p>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="py-6 text-center">
                  <Smartphone
                    className="mx-auto h-5 w-5 text-[var(--cw-muted)]"
                    aria-hidden="true"
                  />
                  <p className="mt-2 text-xs font-medium text-[var(--cw-ink)]">
                    No active notices
                  </p>
                  <p className="mt-0.5 text-xs text-[var(--cw-muted)]">
                    Workspace status alerts appear here once a business is linked.
                  </p>
                </div>
              )}
            </div>
          ) : null}
        </div>

        {/* Personalized top-right profile menu */}
        <div className="relative">
          <button
            ref={accountTriggerRef}
            type="button"
            onClick={() =>
              setOpenMenu((prev) => (prev === "account" ? null : "account"))
            }
            aria-expanded={openMenu === "account"}
            aria-haspopup="menu"
            className="flex min-h-10 items-center gap-2 rounded-xl border border-[var(--cw-border)] bg-[var(--cw-surface)] py-1.5 pl-1.5 pr-2.5 text-left transition-all duration-150 hover:border-[var(--cw-border-strong)] hover:bg-[var(--cw-surface-subtle)]"
          >
            <span
              style={{ backgroundImage: "var(--cw-grad-brand)" }}
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold text-white shadow-xs ring-1 ring-black/5 dark:ring-white/15"
              aria-hidden="true"
            >
              {userInitials}
            </span>
            <span className="max-w-28 truncate text-sm font-medium text-[var(--cw-ink)] sm:max-w-40">
              {displayName}
            </span>
            <ChevronDown
              className={`h-4 w-4 shrink-0 text-[var(--cw-muted)] transition-transform duration-150 ${
                openMenu === "account" ? "rotate-180" : ""
              }`}
              aria-hidden="true"
            />
          </button>

          {openMenu === "account" ? (
            <div
              role="menu"
              aria-label="User profile menu"
              style={{ boxShadow: "var(--cw-shadow-popover)" }}
              className="cw-popover-enter fixed left-4 right-4 top-16 z-40 rounded-2xl border border-[var(--cw-border)] bg-[var(--cw-surface-elevated)] p-2 sm:absolute sm:left-auto sm:right-0 sm:top-full sm:mt-2 sm:w-72"
            >
              {/* User identity + workspace role */}
              <div className="rounded-xl bg-[var(--cw-surface-subtle)]/80 p-3">
                <div className="flex items-center gap-3">
                  <span
                    style={{ backgroundImage: "var(--cw-grad-brand)" }}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-semibold text-white shadow-xs"
                    aria-hidden="true"
                  >
                    {userInitials}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-[var(--cw-ink)]">
                      {displayName}
                    </p>
                    <p className="truncate text-xs text-[var(--cw-muted)]">
                      {user.email || "No email on file"}
                    </p>
                  </div>
                </div>

                <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-[var(--cw-border)] pt-2 text-xs">
                  <span className="truncate font-medium text-[var(--cw-ink-secondary)]">
                    {activeMembership ? businessName : "No active workspace"}
                  </span>
                  {roleLabel ? (
                    <StatusBadge label={roleLabel} tone="info" withIcon={false} />
                  ) : null}
                </div>
              </div>

              {/* Navigation links */}
              <div className="mt-1.5 space-y-0.5">
                <Link
                  role="menuitem"
                  href="/account-settings"
                  onClick={() => setOpenMenu(null)}
                  className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-[var(--cw-ink-secondary)] transition-colors hover:bg-[var(--cw-surface-subtle)] hover:text-[var(--cw-ink)]"
                >
                  <UserCog
                    className="h-4 w-4 text-[var(--cw-muted)]"
                    aria-hidden="true"
                  />
                  <span>Account Settings</span>
                </Link>
                <Link
                  role="menuitem"
                  href="/business-settings"
                  onClick={() => setOpenMenu(null)}
                  className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-[var(--cw-ink-secondary)] transition-colors hover:bg-[var(--cw-surface-subtle)] hover:text-[var(--cw-ink)]"
                >
                  <Settings
                    className="h-4 w-4 text-[var(--cw-muted)]"
                    aria-hidden="true"
                  />
                  <span>Business Settings</span>
                </Link>
              </div>

              {/* Inline theme selector */}
              <div className="mt-1.5 border-t border-[var(--cw-border)] px-2 pt-2.5 pb-1.5">
                <p className="mb-1.5 px-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--cw-muted)]">
                  Theme
                </p>
                <ThemeSelector variant="compact" />
              </div>

              {/* Sign out */}
              <div className="mt-1 border-t border-[var(--cw-border)] pt-1.5">
                <form action={signOutAction}>
                  <button
                    role="menuitem"
                    type="submit"
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm font-medium text-rose-600 transition-colors hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/10"
                  >
                    <LogOut className="h-4 w-4" aria-hidden="true" />
                    <span>Sign Out</span>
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
