"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  Brain,
  MessageSquare,
  Search,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import { Card } from "@/components/ui/BrandLogo";
import { CopyButton } from "@/components/ui/CopyButton";
import { EmptyState, ErrorBanner } from "@/components/ui/StateBlocks";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { RelativeTime } from "@/components/ui/TimestampLabels";
import type { CustomerDirectoryItem } from "@/lib/data/dashboard";
import {
  formatDateTime,
  formatWhatsAppNumber,
  getInitials,
} from "@/lib/formatters";

interface CustomersClientProps {
  customers: CustomerDirectoryItem[];
  memoryOnlyCount: number;
  isTruncated?: boolean;
  totalMessageCount?: number | null;
  error?: string | null;
}

export function CustomersClient({
  customers,
  memoryOnlyCount,
  isTruncated = false,
  totalMessageCount = null,
  error = null,
}: CustomersClientProps) {
  const [query, setQuery] = useState("");
  const [filterMode, setFilterMode] = useState<"all" | "with_memory">("all");
  const [selectedCustomer, setSelectedCustomer] =
    useState<CustomerDirectoryItem | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (selectedCustomer && !dialog.open) {
      dialog.showModal();
    } else if (!selectedCustomer && dialog.open) {
      dialog.close();
    }
  }, [selectedCustomer]);

  const withMemoryCount = useMemo(
    () =>
      customers.filter(
        (c) =>
          Boolean(c.customerName) ||
          c.preferences.length > 0 ||
          Boolean(c.rawMemoryText) ||
          c.metadataEntries.length > 0,
      ).length,
    [customers],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return customers.filter((customer) => {
      const hasMemory =
        Boolean(customer.customerName) ||
        customer.preferences.length > 0 ||
        Boolean(customer.rawMemoryText) ||
        customer.metadataEntries.length > 0;

      if (filterMode === "with_memory" && !hasMemory) return false;
      if (!q) return true;

      const matchName = customer.customerName?.toLowerCase().includes(q);
      const matchPhone = customer.waId.toLowerCase().includes(q);
      const matchFormatted = formatWhatsAppNumber(customer.waId)
        .toLowerCase()
        .includes(q);
      const matchPrefs = customer.preferences.some((p) =>
        p.toLowerCase().includes(q),
      );
      const matchSummary = customer.summary?.toLowerCase().includes(q);

      return Boolean(
        matchName || matchPhone || matchFormatted || matchPrefs || matchSummary,
      );
    });
  }, [customers, query, filterMode]);

  if (error) {
    return (
      <ErrorBanner title="Unable to load customer records" message={error} />
    );
  }

  if (customers.length === 0) {
    return (
      <Card>
        <EmptyState
          icon={Users}
          title="No customers found yet"
          description="Customers are populated automatically from distinct WhatsApp IDs in your business message records, enriched with saved customer memory."
        />
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {isTruncated ? (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-950"
        >
          <AlertTriangle
            className="mt-0.5 h-4 w-4 shrink-0 text-amber-700"
            aria-hidden="true"
          />
          <span>
            Safety limit reached: showing customers derived from the newest
            records
            {typeof totalMessageCount === "number"
              ? ` (${totalMessageCount.toLocaleString("en-US")} total messages stored)`
              : ""}
            . Earlier customers may not be listed.
          </span>
        </div>
      ) : null}

      {/* Toolbar */}
      <Card className="p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <search className="w-full sm:max-w-sm">
            <label htmlFor="customer-search" className="sr-only">
              Search customers by name, WhatsApp number, or preference
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="customer-search"
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search name, number, or preferences…"
                className="min-h-10 w-full rounded-lg border border-slate-200 bg-slate-50/70 py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
              />
            </div>
          </search>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setFilterMode("all")}
              aria-pressed={filterMode === "all"}
              className={`min-h-9 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                filterMode === "all"
                  ? "border-[#0B1528] bg-[#0B1528] text-white"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              All ({customers.length})
            </button>
            <button
              type="button"
              onClick={() => setFilterMode("with_memory")}
              aria-pressed={filterMode === "with_memory"}
              className={`min-h-9 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                filterMode === "with_memory"
                  ? "border-blue-600 bg-blue-600 text-white"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              With Memory ({withMemoryCount})
            </button>
          </div>
        </div>
        {memoryOnlyCount > 0 ? (
          <p className="mt-3 text-xs text-slate-500">
            Note: {memoryOnlyCount} additional{" "}
            {memoryOnlyCount === 1 ? "entry exists" : "entries exist"} in{" "}
            <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[11px]">
              customer_memory
            </code>{" "}
            without message rows in{" "}
            <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[11px]">
              whatsapp_messages
            </code>
            .
          </p>
        ) : null}
      </Card>

      {filtered.length === 0 ? (
        <Card>
          <EmptyState
            icon={Search}
            title="No matching customers"
            description="No customers match your current search query or filter."
            compact
          />
        </Card>
      ) : (
        <>
          {/* Desktop table */}
          <Card className="hidden overflow-hidden md:block">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <caption className="sr-only">
                  WhatsApp customers and saved memory preferences
                </caption>
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/90 text-xs font-semibold uppercase tracking-wider text-slate-600">
                    <th scope="col" className="px-5 py-3.5">
                      Customer
                    </th>
                    <th scope="col" className="px-5 py-3.5">
                      WhatsApp Number
                    </th>
                    <th scope="col" className="px-5 py-3.5">
                      Saved Preferences
                    </th>
                    <th scope="col" className="px-5 py-3.5">
                      Last Interaction
                    </th>
                    <th scope="col" className="px-5 py-3.5 text-right">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map((customer) => {
                    const displayTitle =
                      customer.customerName ||
                      formatWhatsAppNumber(customer.waId);
                    const hasAnyMemory =
                      customer.preferences.length > 0 ||
                      Boolean(customer.rawMemoryText) ||
                      customer.metadataEntries.length > 0;

                    return (
                      <tr
                        key={customer.waId}
                        className="transition-colors hover:bg-slate-50/70"
                      >
                        <td className="px-5 py-4 align-top">
                          <div className="flex items-center gap-3">
                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-700">
                              {getInitials(displayTitle)}
                            </span>
                            <div className="min-w-0">
                              <p className="font-semibold text-slate-900">
                                {customer.customerName || (
                                  <span className="font-normal text-slate-500">
                                    Unknown name
                                  </span>
                                )}
                              </p>
                              <p className="text-xs text-slate-500 tabular-nums">
                                {customer.messageCount}{" "}
                                {customer.messageCount === 1
                                  ? "message"
                                  : "messages"}{" "}
                                ({customer.inboundCount} in ·{" "}
                                {customer.outboundCount} out)
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="px-5 py-4 align-top">
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono text-xs font-medium text-slate-800">
                              {formatWhatsAppNumber(customer.waId)}
                            </span>
                            <CopyButton
                              value={customer.waId}
                              label={`Copy WhatsApp number ${customer.waId}`}
                            />
                          </div>
                        </td>

                        <td className="max-w-xs px-5 py-4 align-top">
                          {customer.preferences.length > 0 ? (
                            <div className="flex flex-wrap gap-1.5">
                              {customer.preferences.slice(0, 3).map((pref) => (
                                <span
                                  key={pref}
                                  className="inline-flex items-center rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-xs font-medium text-blue-900"
                                >
                                  {pref}
                                </span>
                              ))}
                              {customer.preferences.length > 3 ? (
                                <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
                                  +{customer.preferences.length - 3} more
                                </span>
                              ) : null}
                            </div>
                          ) : customer.summary ? (
                            <p className="line-clamp-2 text-xs text-slate-600">
                              {customer.summary}
                            </p>
                          ) : (
                            <span className="text-xs text-slate-400">
                              No preferences saved
                            </span>
                          )}
                        </td>

                        <td className="px-5 py-4 align-top">
                          <p className="text-xs font-medium text-slate-800">
                            <RelativeTime iso={customer.lastInteraction} />
                          </p>
                          <p className="mt-0.5 text-[11px] text-slate-500">
                            {formatDateTime(customer.lastInteraction)}
                          </p>
                        </td>

                        <td className="px-5 py-4 text-right align-top">
                          <div className="inline-flex items-center justify-end gap-2">
                            {hasAnyMemory ? (
                              <button
                                type="button"
                                onClick={() => setSelectedCustomer(customer)}
                                className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                              >
                                <Brain
                                  className="h-3.5 w-3.5 text-blue-600"
                                  aria-hidden="true"
                                />
                                <span>Memory</span>
                              </button>
                            ) : null}
                            <Link
                              href={`/conversations?wa_id=${encodeURIComponent(customer.waId)}`}
                              className="inline-flex min-h-8 items-center gap-1 rounded-lg bg-[#0B1528] px-2.5 py-1 text-xs font-medium text-white hover:bg-[#172b4d]"
                            >
                              <span>Thread</span>
                              <ArrowUpRight
                                className="h-3.5 w-3.5"
                                aria-hidden="true"
                              />
                            </Link>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>

          {/* Mobile cards */}
          <div className="space-y-3 md:hidden">
            {filtered.map((customer) => {
              const displayTitle =
                customer.customerName || formatWhatsAppNumber(customer.waId);
              const hasAnyMemory =
                customer.preferences.length > 0 ||
                Boolean(customer.rawMemoryText) ||
                customer.metadataEntries.length > 0;

              return (
                <Card key={customer.waId} className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-700">
                        {getInitials(displayTitle)}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900">
                          {customer.customerName || "Unknown name"}
                        </p>
                        <div className="mt-0.5 flex items-center gap-1.5">
                          <span className="truncate font-mono text-xs text-slate-600">
                            {formatWhatsAppNumber(customer.waId)}
                          </span>
                          <CopyButton
                            value={customer.waId}
                            label={`Copy WhatsApp number ${customer.waId}`}
                          />
                        </div>
                      </div>
                    </div>
                    <span className="shrink-0 text-xs text-slate-500">
                      <RelativeTime iso={customer.lastInteraction} />
                    </span>
                  </div>

                  <div className="mt-3 border-t border-slate-100 pt-3">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      Saved Preferences
                    </p>
                    {customer.preferences.length > 0 ? (
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {customer.preferences.map((pref) => (
                          <span
                            key={pref}
                            className="rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-xs font-medium text-blue-900"
                          >
                            {pref}
                          </span>
                        ))}
                      </div>
                    ) : customer.summary ? (
                      <p className="mt-1 text-xs text-slate-600">
                        {customer.summary}
                      </p>
                    ) : (
                      <p className="mt-1 text-xs text-slate-400">
                        No preferences saved
                      </p>
                    )}
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                    <span className="text-xs text-slate-500 tabular-nums">
                      {customer.messageCount} messages
                    </span>
                    <div className="flex items-center gap-2">
                      {hasAnyMemory ? (
                        <button
                          type="button"
                          onClick={() => setSelectedCustomer(customer)}
                          className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700"
                        >
                          <Brain className="h-3.5 w-3.5 text-blue-600" aria-hidden="true" />
                          <span>Memory</span>
                        </button>
                      ) : null}
                      <Link
                        href={`/conversations?wa_id=${encodeURIComponent(customer.waId)}`}
                        className="inline-flex min-h-9 items-center gap-1 rounded-lg bg-[#0B1528] px-3 py-1.5 text-xs font-medium text-white"
                      >
                        <span>Thread</span>
                        <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        </>
      )}

      {/* Customer memory detail modal */}
      <dialog
        ref={dialogRef}
        aria-labelledby="customer-memory-title"
        onClose={() => setSelectedCustomer(null)}
        onClick={(event) => {
          if (event.target === dialogRef.current) {
            setSelectedCustomer(null);
          }
        }}
        className="m-auto w-[min(34rem,calc(100dvw-2rem))] rounded-2xl border border-slate-200 bg-white p-0 text-slate-900 shadow-2xl backdrop:bg-slate-950/50"
      >
        {selectedCustomer ? (
          <div className="flex max-h-[85dvh] flex-col">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-6 py-4">
              <div>
                <div className="flex items-center gap-2">
                  <Sparkles
                    className="h-4 w-4 text-blue-600"
                    aria-hidden="true"
                  />
                  <h2
                    id="customer-memory-title"
                    className="text-base font-semibold text-slate-900"
                  >
                    {selectedCustomer.customerName ||
                      formatWhatsAppNumber(selectedCustomer.waId)}
                  </h2>
                </div>
                <p className="mt-0.5 font-mono text-xs text-slate-500">
                  {formatWhatsAppNumber(selectedCustomer.waId)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCustomer(null)}
                aria-label="Close customer memory dialog"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="scroll-contain scroll-thin space-y-5 overflow-y-auto px-6 py-5 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge
                  label={`${selectedCustomer.messageCount} messages`}
                  tone="neutral"
                />
                {selectedCustomer.memoryUpdatedAt ? (
                  <StatusBadge
                    label={`Memory updated ${formatDateTime(selectedCustomer.memoryUpdatedAt)}`}
                    tone="info"
                  />
                ) : null}
              </div>

              {selectedCustomer.preferences.length > 0 ? (
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Saved Preferences
                  </h3>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {selectedCustomer.preferences.map((pref) => (
                      <span
                        key={pref}
                        className="rounded-full border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-900"
                      >
                        {pref}
                      </span>
                    ))}
                  </div>
                </div>
              ) : null}

              {selectedCustomer.rawMemoryText ? (
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Stored Memory Record
                  </h3>
                  <pre className="mt-2 overflow-x-auto whitespace-pre-wrap break-words rounded-xl border border-slate-200 bg-slate-50 p-3.5 font-mono text-xs leading-relaxed text-slate-800">
                    {selectedCustomer.rawMemoryText}
                  </pre>
                </div>
              ) : null}

              {selectedCustomer.metadataEntries.length > 0 ? (
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Metadata
                  </h3>
                  <dl className="mt-2 divide-y divide-slate-100 rounded-xl border border-slate-200 bg-slate-50/70">
                    {selectedCustomer.metadataEntries.map((entry) => (
                      <div
                        key={entry.key}
                        className="flex flex-col gap-1 px-3.5 py-2.5 text-xs sm:flex-row sm:justify-between sm:gap-4"
                      >
                        <dt className="font-mono font-medium text-slate-600">
                          {entry.key}
                        </dt>
                        <dd className="break-all text-slate-900">
                          {entry.value}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </div>
              ) : null}
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-slate-100 px-6 py-4">
              <button
                type="button"
                onClick={() => setSelectedCustomer(null)}
                className="min-h-9 rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Close
              </button>
              <Link
                href={`/conversations?wa_id=${encodeURIComponent(selectedCustomer.waId)}`}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-[#0B1528] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#172b4d]"
              >
                <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Open Conversation</span>
              </Link>
            </div>
          </div>
        ) : null}
      </dialog>
    </div>
  );
}
