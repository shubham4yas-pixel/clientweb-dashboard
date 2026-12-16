"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  Bot,
  Eye,
  MessageSquare,
  RefreshCw,
  Search,
  Sparkles,
  User,
} from "lucide-react";
import { CopyButton } from "@/components/ui/CopyButton";
import { EmptyState, ErrorBanner } from "@/components/ui/StateBlocks";
import { StatusBadge } from "@/components/ui/StatusBadge";
import {
  DayDividerLabel,
  RelativeTime,
} from "@/components/ui/TimestampLabels";
import type { ConversationThread } from "@/lib/data/dashboard";
import {
  formatDayKey,
  formatMessageTime,
  formatWhatsAppNumber,
  getInitials,
  normalizeMessageRole,
} from "@/lib/formatters";

interface ConversationsClientProps {
  threads: ConversationThread[];
  initialSelectedWaId?: string | null;
  isTruncated?: boolean;
  totalMessageCount?: number | null;
  error?: string | null;
}

export function ConversationsClient({
  threads,
  initialSelectedWaId = null,
  isTruncated = false,
  totalMessageCount = null,
  error = null,
}: ConversationsClientProps) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [selectedWaId, setSelectedWaId] = useState<string | null>(() => {
    if (
      initialSelectedWaId &&
      threads.some((thread) => thread.waId === initialSelectedWaId)
    ) {
      return initialSelectedWaId;
    }
    return threads[0]?.waId ?? null;
  });
  const [mobileShowDetail, setMobileShowDetail] = useState<boolean>(
    Boolean(
      initialSelectedWaId &&
        threads.some((thread) => thread.waId === initialSelectedWaId),
    ),
  );
  const [refreshing, setRefreshing] = useState(false);
  const messageScrollRef = useRef<HTMLDivElement>(null);

  const filteredThreads = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return threads;
    return threads.filter((thread) => {
      const nameMatch = thread.customerName?.toLowerCase().includes(q);
      const waMatch = thread.waId.toLowerCase().includes(q);
      const formattedMatch = formatWhatsAppNumber(thread.waId)
        .toLowerCase()
        .includes(q);
      const previewMatch = thread.lastMessage.toLowerCase().includes(q);
      return Boolean(nameMatch || waMatch || formattedMatch || previewMatch);
    });
  }, [threads, query]);

  const activeThread = useMemo(() => {
    return (
      threads.find((thread) => thread.waId === selectedWaId) ??
      filteredThreads[0] ??
      null
    );
  }, [threads, filteredThreads, selectedWaId]);

  useEffect(() => {
    const el = messageScrollRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [activeThread?.waId, activeThread?.messages.length]);

  function handleSelectThread(waId: string) {
    setSelectedWaId(waId);
    setMobileShowDetail(true);
  }

  function handleRefresh() {
    setRefreshing(true);
    router.refresh();
    setTimeout(() => setRefreshing(false), 500);
  }

  if (error) {
    return (
      <ErrorBanner
        title="Unable to load conversations"
        message={error}
        action={
          <button
            type="button"
            onClick={handleRefresh}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-medium text-rose-900 hover:bg-rose-50"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Retry</span>
          </button>
        }
      />
    );
  }

  if (threads.length === 0) {
    return (
      <div className="rounded-xl border border-slate-200/90 bg-white shadow-xs">
        <EmptyState
          icon={MessageSquare}
          title="No WhatsApp conversations recorded"
          description="Incoming customer messages and AI responses stored in whatsapp_messages for your business will appear in this WhatsApp-style inbox."
        />
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {isTruncated ? (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-950"
        >
          <AlertTriangle
            className="mt-0.5 h-4 w-4 shrink-0 text-amber-700"
            aria-hidden="true"
          />
          <span>
            Safety limit reached: displaying conversations from the newest
            50,000 messages
            {typeof totalMessageCount === "number"
              ? ` out of ${totalMessageCount.toLocaleString("en-US")} total`
              : ""}
            . Older threads or messages may be omitted.
          </span>
        </div>
      ) : null}

      <div className="grid h-[calc(100dvh-13.5rem)] min-h-[32rem] overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] md:grid-cols-12">
      {/* Left pane: customer / thread list */}
      <section
        aria-label="Conversation threads"
        className={`flex min-h-0 flex-col border-slate-200 md:col-span-5 md:border-r lg:col-span-4 ${
          mobileShowDetail ? "hidden md:flex" : "flex"
        }`}
      >
        <div className="shrink-0 space-y-3 border-b border-slate-200/80 p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-600">
              Chats ({filteredThreads.length})
            </span>
            <button
              type="button"
              onClick={handleRefresh}
              aria-label="Refresh conversations"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
                aria-hidden="true"
              />
              <span>Refresh</span>
            </button>
          </div>

          <search>
            <label htmlFor="conversation-search" className="sr-only">
              Search conversations by customer name, phone number, or message
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="conversation-search"
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search name, number, or text…"
                className="min-h-10 w-full rounded-lg border border-slate-200 bg-slate-50/70 py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
              />
            </div>
          </search>
        </div>

        {filteredThreads.length === 0 ? (
          <div className="flex flex-1 items-center justify-center p-6 text-center">
            <div>
              <p className="text-sm font-medium text-slate-800">
                No matching conversations
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Try clearing your search filter.
              </p>
            </div>
          </div>
        ) : (
          <ul className="scroll-contain scroll-thin flex-1 divide-y divide-slate-100 overflow-y-auto">
            {filteredThreads.map((thread) => {
              const isSelected = activeThread?.waId === thread.waId;
              const displayTitle =
                thread.customerName || formatWhatsAppNumber(thread.waId);
              return (
                <li key={thread.waId}>
                  <button
                    type="button"
                    onClick={() => handleSelectThread(thread.waId)}
                    aria-current={isSelected ? "true" : undefined}
                    className={`flex w-full items-start gap-3 px-4 py-3.5 text-left transition-colors ${
                      isSelected
                        ? "bg-blue-50/80 ring-1 ring-inset ring-blue-200/70"
                        : "hover:bg-slate-50"
                    }`}
                  >
                    <span
                      className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                        isSelected
                          ? "bg-[#0B1528] text-white"
                          : "bg-slate-100 text-slate-700"
                      }`}
                    >
                      {getInitials(displayTitle)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <p className="truncate text-sm font-semibold text-slate-900">
                          {displayTitle}
                        </p>
                        <span className="shrink-0 text-[11px] text-slate-500 tabular-nums">
                          <RelativeTime iso={thread.lastMessageAt} />
                        </span>
                      </div>
                      {thread.customerName ? (
                        <p className="truncate font-mono text-[11px] text-slate-500">
                          {formatWhatsAppNumber(thread.waId)}
                        </p>
                      ) : null}
                      <div className="mt-1 flex items-center justify-between gap-2">
                        <p className="truncate text-xs text-slate-600">
                          {thread.lastRole === "assistant" ? (
                            <span className="font-medium text-blue-700">
                              AI:{" "}
                            </span>
                          ) : null}
                          {thread.lastMessage}
                        </p>
                        <span className="shrink-0 rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 tabular-nums">
                          {thread.messageCount}
                        </span>
                      </div>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Right pane: selected conversation transcript */}
      <section
        aria-label="Selected conversation transcript"
        className={`flex min-h-0 flex-col bg-slate-50/60 md:col-span-7 lg:col-span-8 ${
          mobileShowDetail ? "flex" : "hidden md:flex"
        }`}
      >
        {!activeThread ? (
          <div className="flex flex-1 items-center justify-center p-6">
            <EmptyState
              icon={MessageSquare}
              title="Select a conversation"
              description="Choose a WhatsApp customer thread on the left to inspect its full message history."
              compact
            />
          </div>
        ) : (
          <>
            {/* Thread header */}
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3 sm:px-5">
              <div className="flex min-w-0 items-center gap-3">
                <button
                  type="button"
                  onClick={() => setMobileShowDetail(false)}
                  aria-label="Back to conversation list"
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 md:hidden"
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                </button>
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#0B1528] text-xs font-semibold text-white">
                  {getInitials(
                    activeThread.customerName ||
                      formatWhatsAppNumber(activeThread.waId),
                  )}
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="truncate text-sm font-semibold text-slate-900">
                      {activeThread.customerName ||
                        formatWhatsAppNumber(activeThread.waId)}
                    </h2>
                    <CopyButton
                      value={activeThread.waId}
                      label={`Copy WhatsApp number ${activeThread.waId}`}
                    />
                  </div>
                  <p className="truncate font-mono text-xs text-slate-500">
                    {formatWhatsAppNumber(activeThread.waId)} ·{" "}
                    {activeThread.messageCount}{" "}
                    {activeThread.messageCount === 1 ? "message" : "messages"}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {activeThread.memory?.preferences.length ? (
                  <StatusBadge
                    label={`${activeThread.memory.preferences.length} memory ${
                      activeThread.memory.preferences.length === 1
                        ? "note"
                        : "notes"
                    }`}
                    tone="info"
                  />
                ) : null}
                <StatusBadge label="Read-only" tone="neutral" />
              </div>
            </div>

            {/* Optional customer memory context bar */}
            {activeThread.memory &&
            (activeThread.memory.preferences.length > 0 ||
              activeThread.memory.summary) ? (
              <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-blue-100 bg-blue-50/70 px-4 py-2 text-xs text-blue-950 sm:px-5">
                <span className="inline-flex items-center gap-1 font-semibold text-blue-800">
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  Customer memory:
                </span>
                {activeThread.memory.preferences.slice(0, 4).map((pref) => (
                  <span
                    key={pref}
                    className="rounded-full border border-blue-200 bg-white px-2 py-0.5 text-[11px] font-medium text-blue-900"
                  >
                    {pref}
                  </span>
                ))}
                {activeThread.memory.preferences.length === 0 &&
                activeThread.memory.summary ? (
                  <span className="line-clamp-1 text-blue-900">
                    {activeThread.memory.summary}
                  </span>
                ) : null}
              </div>
            ) : null}

            {/* Message timeline */}
            <div
              ref={messageScrollRef}
              className="scroll-contain scroll-thin flex-1 space-y-4 overflow-y-auto px-4 py-5 sm:px-6"
            >
              {activeThread.messages.map((msg, index) => {
                const prev = activeThread.messages[index - 1];
                const currentDay = formatDayKey(msg.created_at);
                const prevDay = prev ? formatDayKey(prev.created_at) : null;
                const showDateDivider = currentDay !== prevDay;
                const normalizedRole = normalizeMessageRole(msg.role);
                const msgKey = `${msg.wa_message_id ?? msg.created_at}-${index}`;

                return (
                  <div key={msgKey} className="space-y-3">
                    {showDateDivider ? (
                      <div className="flex justify-center">
                        <span className="rounded-full border border-slate-200 bg-white px-3 py-0.5 text-[11px] font-medium text-slate-600 shadow-2xs">
                          <DayDividerLabel iso={msg.created_at} />
                        </span>
                      </div>
                    ) : null}

                    {normalizedRole === "system" ? (
                      <div className="flex justify-center">
                        <div className="max-w-lg rounded-xl border border-slate-200 bg-slate-100 px-3.5 py-2 text-center text-xs text-slate-700">
                          <p className="whitespace-pre-wrap break-words">
                            {msg.content || "(Empty system message)"}
                          </p>
                          <p className="mt-1 text-[10px] text-slate-500">
                            {formatMessageTime(msg.created_at)}
                          </p>
                        </div>
                      </div>
                    ) : normalizedRole === "assistant" ? (
                      <div className="flex justify-end">
                        <article className="max-w-[85%] rounded-2xl rounded-tr-xs bg-[#0B1528] px-4 py-3 text-white shadow-xs sm:max-w-[75%]">
                          <div className="mb-1 flex items-center justify-between gap-4 text-[11px] text-blue-200">
                            <span className="inline-flex items-center gap-1 font-medium">
                              <Bot className="h-3 w-3" aria-hidden="true" />
                              AI Assistant
                            </span>
                            <time
                              dateTime={msg.created_at}
                              className="tabular-nums text-slate-300"
                            >
                              {formatMessageTime(msg.created_at)}
                            </time>
                          </div>
                          <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-50">
                            {msg.content || "(Empty message)"}
                          </p>
                        </article>
                      </div>
                    ) : (
                      <div className="flex justify-start">
                        <article className="max-w-[85%] rounded-2xl rounded-tl-xs border border-slate-200/90 bg-white px-4 py-3 text-slate-900 shadow-2xs sm:max-w-[75%]">
                          <div className="mb-1 flex items-center justify-between gap-4 text-[11px] text-slate-500">
                            <span className="inline-flex items-center gap-1 font-medium text-slate-700">
                              <User className="h-3 w-3" aria-hidden="true" />
                              {activeThread.customerName || "Customer"}
                            </span>
                            <time
                              dateTime={msg.created_at}
                              className="tabular-nums"
                            >
                              {formatMessageTime(msg.created_at)}
                            </time>
                          </div>
                          <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-800">
                            {msg.content || "(Empty message)"}
                          </p>
                        </article>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Read-only footer */}
            <div className="flex shrink-0 items-center justify-between gap-3 border-t border-slate-200 bg-white px-4 py-3 text-xs text-slate-600 sm:px-5">
              <div className="flex items-center gap-2">
                <Eye
                  className="h-4 w-4 shrink-0 text-slate-400"
                  aria-hidden="true"
                />
                <span>
                  Read-only transcript — outbound replies are handled
                  automatically by your WhatsApp AI assistant.
                </span>
              </div>
            </div>
          </>
        )}
      </section>
      </div>
    </div>
  );
}
