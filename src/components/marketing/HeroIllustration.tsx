"use client";

import { useState } from "react";
import {
  Bot,
  Check,
  CheckCheck,
  Lock,
  MessageSquare,
  Sparkles,
} from "lucide-react";

interface ScenarioItem {
  id: string;
  tabLabel: string;
  customerMessage: string;
  customerTime: string;
  assistantReply: string;
  assistantTime: string;
  savedPreference: string;
  memorySummary: string;
  groundedFrom: string;
  workspaceName: string;
}

const SCENARIOS: ScenarioItem[] = [
  {
    id: "hours",
    tabLabel: "Hours & Style Preference",
    customerMessage:
      "Hi! Please keep replies brief. What are your weekend opening hours?",
    customerTime: "10:14 AM",
    assistantReply:
      "Got it — I'll keep replies brief. Demo Cafe is open Saturday and Sunday from 8:00 AM to 9:30 PM.",
    assistantTime: "10:14 AM",
    savedPreference: "Concise replies",
    memorySummary: "Preference saved: short, direct answers",
    groundedFrom: "Business Info + Communication Preference",
    workspaceName: "Demo Cafe",
  },
  {
    id: "memory",
    tabLabel: "Returning Customer Memory",
    customerMessage:
      "Hey! Do you still remember my reply preference and what you offer?",
    customerTime: "10:18 AM",
    assistantReply:
      "Here's what I remember: you prefer short and concise replies. For offerings, we serve specialty espresso drinks, cold brew, and fresh pastries.",
    assistantTime: "10:18 AM",
    savedPreference: "Concise replies",
    memorySummary: "Deterministic preference lookup + Business KB",
    groundedFrom: "Customer Memory + Products & Services",
    workspaceName: "Demo Cafe",
  },
];

export function HeroIllustration() {
  const [activeId, setActiveId] = useState<string>(SCENARIOS[0].id);
  const scenario =
    SCENARIOS.find((item) => item.id === activeId) ?? SCENARIOS[0];

  return (
    <div className="relative mx-auto w-full max-w-6xl">
      {/* Subtle aura */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-x-6 -top-8 bottom-4 rounded-3xl bg-gradient-to-tr from-blue-600/15 via-indigo-500/10 to-sky-400/10 blur-2xl"
      />

      <div className="relative overflow-hidden rounded-2xl border border-[var(--cw-border-strong)] bg-[var(--cw-surface)] shadow-[var(--cw-shadow-popover)]">
        {/* Top frame header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--cw-border)] bg-[var(--cw-surface-subtle)]/80 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-slate-300 dark:bg-slate-600" />
            <span className="h-2.5 w-2.5 rounded-full bg-slate-300 dark:bg-slate-600" />
            <span className="h-2.5 w-2.5 rounded-full bg-slate-300 dark:bg-slate-600" />
            <span className="ml-2 text-xs font-medium text-[var(--cw-muted)]">
              Illustrative Product Preview
            </span>
          </div>

          <div
            role="tablist"
            aria-label="Preview interaction scenario"
            className="inline-flex rounded-xl border border-[var(--cw-border)] bg-[var(--cw-surface)] p-0.5"
          >
            {SCENARIOS.map((item) => {
              const selected = item.id === scenario.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setActiveId(item.id)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-all ${
                    selected
                      ? "cw-btn-gradient text-white shadow-xs"
                      : "text-[var(--cw-muted)] hover:text-[var(--cw-ink)]"
                  }`}
                >
                  {item.tabLabel}
                </button>
              );
            })}
          </div>
        </div>

        {/* Dual-pane layout: WhatsApp Thread + ClientWeb Dashboard Context */}
        <div className="grid lg:grid-cols-12">
          {/* Left: Customer WhatsApp experience */}
          <div
            style={{ backgroundImage: "var(--cw-grad-navy-depth)" }}
            className="flex flex-col justify-between p-5 text-white sm:p-6 lg:col-span-6"
          >
            <div>
              <div className="flex items-center justify-between border-b border-white/10 pb-3.5">
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-400/30">
                    <MessageSquare className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-white">
                      {scenario.workspaceName} · WhatsApp
                    </p>
                    <p className="text-[11px] text-emerald-300/90">
                      AI Assistant Active
                    </p>
                  </div>
                </div>
                <span className="rounded-full border border-white/15 bg-white/10 px-2.5 py-0.5 text-[11px] font-medium text-blue-200">
                  Cloud API v27.0
                </span>
              </div>

              <div className="mt-5 space-y-3.5">
                {/* Customer bubble */}
                <div className="flex justify-start">
                  <div className="max-w-[85%] rounded-2xl rounded-tl-sm border border-white/10 bg-white/10 px-4 py-3 text-xs leading-relaxed text-slate-100 backdrop-blur-xs sm:text-sm">
                    <p>{scenario.customerMessage}</p>
                    <p className="mt-1.5 text-[10px] text-slate-300/75">
                      {scenario.customerTime}
                    </p>
                  </div>
                </div>

                {/* AI Assistant bubble */}
                <div className="flex justify-end">
                  <div className="max-w-[88%] rounded-2xl rounded-tr-sm border border-blue-400/30 bg-blue-600/35 px-4 py-3 text-xs leading-relaxed text-white shadow-sm sm:text-sm">
                    <div className="mb-1 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-blue-200">
                      <Bot className="h-3 w-3" aria-hidden="true" />
                      <span>ClientWeb AI Reply</span>
                    </div>
                    <p>{scenario.assistantReply}</p>
                    <div className="mt-1.5 flex items-center justify-end gap-1 text-[10px] text-blue-200/80">
                      <span>{scenario.assistantTime}</span>
                      <CheckCheck className="h-3 w-3" aria-hidden="true" />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-5 flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5 text-[11px] text-slate-300">
              <span>Strictly grounded to {scenario.workspaceName} rules</span>
              <span className="inline-flex items-center gap-1 font-medium text-emerald-300">
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                Scope enforced
              </span>
            </div>
          </div>

          {/* Right: Synchronized ClientWeb Workspace View */}
          <div className="flex flex-col justify-between bg-[var(--cw-canvas)] p-5 sm:p-6 lg:col-span-6">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                    Synced Dashboard Workspace
                  </p>
                  <p className="mt-0.5 text-sm font-semibold text-[var(--cw-ink)]">
                    {scenario.workspaceName} · Live Record
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  WhatsApp Connected
                </span>
              </div>

              {/* Saved Customer Memory Card */}
              <div className="rounded-xl border border-[var(--cw-border)] bg-[var(--cw-surface)] p-4 shadow-2xs">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[var(--cw-ink)]">
                    <Sparkles
                      className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400"
                      aria-hidden="true"
                    />
                    <span>Customer Memory &amp; Preferences</span>
                  </div>
                  <span className="rounded-full bg-blue-500/10 px-2 py-0.5 text-[11px] font-medium text-blue-700 dark:text-blue-300">
                    {scenario.savedPreference}
                  </span>
                </div>
                <p className="mt-2 text-xs text-[var(--cw-ink-secondary)]">
                  {scenario.memorySummary}
                </p>
              </div>

              {/* Response Grounding Card */}
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-[var(--cw-border)] bg-[var(--cw-surface)] p-3.5 shadow-2xs">
                  <p className="text-[11px] font-medium text-[var(--cw-muted)]">
                    Knowledge Used
                  </p>
                  <p className="mt-1 text-xs font-semibold text-[var(--cw-ink)]">
                    {scenario.groundedFrom}
                  </p>
                </div>
                <div className="rounded-xl border border-[var(--cw-border)] bg-[var(--cw-surface)] p-3.5 shadow-2xs">
                  <p className="text-[11px] font-medium text-[var(--cw-muted)]">
                    Tenant Boundary
                  </p>
                  <p className="mt-1 inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--cw-ink)]">
                    <Lock
                      className="h-3 w-3 text-blue-600 dark:text-blue-400"
                      aria-hidden="true"
                    />
                    <span>Isolated to {scenario.workspaceName}</span>
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-5 flex items-center justify-between border-t border-[var(--cw-border)] pt-3.5 text-xs text-[var(--cw-muted)]">
              <span>Read-only thread synced to dashboard</span>
              <span className="font-mono text-[11px] text-[var(--cw-ink-secondary)]">
                role: owner / staff view
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
