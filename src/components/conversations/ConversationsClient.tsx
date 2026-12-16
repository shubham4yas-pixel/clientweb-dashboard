"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowDown,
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
  const [showMemoryDetail, setShowMemoryDetail] = useState(false);
  const [showScrollBottom, setShowScrollBottom] = useState(false);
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

  function handleScrollContainer() {
    const el = messageScrollRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    setShowScrollBottom(distanceFromBottom > 180);
  }

  function scrollToLatest() {
    const el = messageScrollRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }

  function handleSelectThread(waId: string) {
    setSelectedWaId(waId);
    setMobileShowDetail(true);
    setShowMemoryDetail(false);
    if (typeof window !== "undefined") {
      const nextUrl = `${window.location.pathname}?wa_id=${encodeURIComponent(waId)}`;
      window.history.replaceState(null, "", nextUrl);
    }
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
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-300 bg-white px-3 py-1.5 text-xs font-medium text-rose-900 hover:bg-rose-50 dark:border-rose-500/40 dark:bg-rose-950/60 dark:text-rose-100"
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
      <div className="cw-card">
        <EmptyState
          icon={MessageSquare}
          title="No conversations yet"
          description="Customer WhatsApp threads and AI assistant replies for this workspace will appear here once messages arrive."
        />
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {isTruncated ? (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-950 dark:border-amber-400/25 dark:bg-amber-500/12 dark:text-amber-200"
        >
          <AlertTriangle
            className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-300"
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

      <div className="cw-card grid min-h-[28rem] overflow-hidden md:h-[calc(100dvh-13rem)] md:min-h-[34rem] md:grid-cols-12">
        {/* Left pane: customer / thread list */}
        <section
          aria-label="Conversation threads"
          className={`flex min-h-0 flex-col border-[var(--cw-border)] md:col-span-5 md:border-r lg:col-span-4 ${
            mobileShowDetail ? "hidden md:flex" : "flex max-h-[75dvh] md:max-h-none"
          }`}
        >
          <div className="shrink-0 space-y-3 border-b border-[var(--cw-border)] p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--cw-muted)]">
                Threads ({filteredThreads.length})
              </span>
              <button
                type="button"
                onClick={handleRefresh}
                aria-label="Refresh conversations"
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--cw-border)] bg-[var(--cw-surface)] px-2.5 text-xs font-medium text-[var(--cw-ink-secondary)] transition-colors hover:bg-[var(--cw-surface-subtle)] hover:text-[var(--cw-ink)]"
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
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--cw-muted)]"
                  aria-hidden="true"
                />
                <input
                  id="conversation-search"
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search name, number, or message…"
                  className="min-h-10 w-full rounded-xl border border-[var(--cw-border)] bg-[var(--cw-surface-subtle)]/75 py-2 pl-9 pr-3 text-sm text-[var(--cw-ink)] placeholder:text-[var(--cw-muted)] focus:border-[var(--cw-accent)] focus:bg-[var(--cw-surface)] focus:outline-none"
                />
              </div>
            </search>
          </div>

          {filteredThreads.length === 0 ? (
            <div className="flex flex-1 items-center justify-center p-6 text-center">
              <div>
                <p className="text-sm font-medium text-[var(--cw-ink)]">
                  No matching conversations
                </p>
                <p className="mt-1 text-xs text-[var(--cw-muted)]">
                  Try clearing your search filter.
                </p>
              </div>
            </div>
          ) : (
            <ul className="scroll-contain scroll-thin flex-1 divide-y divide-[var(--cw-border)] overflow-y-auto">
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
                      className={`relative flex w-full items-start gap-3 px-4 py-3.5 text-left transition-colors duration-150 ${
                        isSelected
                          ? "bg-blue-50/85 dark:bg-blue-500/15"
                          : "hover:bg-[var(--cw-surface-subtle)]/75"
                      }`}
                    >
                      {isSelected ? (
                        <span
                          aria-hidden="true"
                          style={{ backgroundImage: "var(--cw-grad-accent)" }}
                          className="absolute inset-y-2 left-0 w-1 rounded-r-full"
                        />
                      ) : null}
                      <span
                        style={
                          isSelected
                            ? { backgroundImage: "var(--cw-grad-brand)" }
                            : undefined
                        }
                        className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-semibold transition-all ${
                          isSelected
                            ? "text-white shadow-xs"
                            : "border border-[var(--cw-border)] bg-[var(--cw-surface-subtle)] text-[var(--cw-ink-secondary)]"
                        }`}
                      >
                        {getInitials(displayTitle)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline justify-between gap-2">
                          <p className="truncate text-sm font-semibold text-[var(--cw-ink)]">
                            {displayTitle}
                          </p>
                          <span className="shrink-0 text-[11px] text-[var(--cw-muted)] tabular-nums">
                            <RelativeTime iso={thread.lastMessageAt} />
                          </span>
                        </div>
                        {thread.customerName ? (
                          <p className="truncate font-mono text-[11px] text-[var(--cw-muted)]">
                            {formatWhatsAppNumber(thread.waId)}
                          </p>
                        ) : null}
                        <div className="mt-1 flex items-center justify-between gap-2">
                          <p className="truncate text-xs text-[var(--cw-ink-secondary)]">
                            {thread.lastRole === "assistant" ? (
                              <span className="font-semibold text-blue-600 dark:text-blue-400">
                                AI:{" "}
                              </span>
                            ) : null}
                            {thread.lastMessage}
                          </p>
                          <span className="shrink-0 rounded-full border border-[var(--cw-border)] bg-[var(--cw-surface-subtle)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--cw-muted)] tabular-nums">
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
          className={`relative flex min-h-0 flex-col bg-[var(--cw-canvas)]/70 md:col-span-7 lg:col-span-8 ${
            mobileShowDetail ? "flex min-h-[30rem]" : "hidden md:flex"
          }`}
        >
          {!activeThread ? (
            <div className="flex flex-1 items-center justify-center p-6">
              <EmptyState
                icon={MessageSquare}
                title="Select a conversation"
                description="Choose a customer thread on the left to read its full message timeline."
                compact
              />
            </div>
          ) : (
            <>
              {/* Thread header */}
              <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-[var(--cw-border)] bg-[var(--cw-surface)] px-4 py-3 sm:px-5">
                <div className="flex min-w-0 items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setMobileShowDetail(false)}
                    aria-label="Back to conversation list"
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--cw-border)] bg-[var(--cw-surface)] text-[var(--cw-ink-secondary)] transition-colors hover:bg-[var(--cw-surface-subtle)] md:hidden"
                  >
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <span
                    style={{ backgroundImage: "var(--cw-grad-brand)" }}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-semibold text-white shadow-xs"
                  >
                    {getInitials(
                      activeThread.customerName ||
                        formatWhatsAppNumber(activeThread.waId),
                    )}
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="truncate text-sm font-semibold text-[var(--cw-ink)]">
                        {activeThread.customerName ||
                          formatWhatsAppNumber(activeThread.waId)}
                      </h2>
                      <CopyButton
                        value={activeThread.waId}
                        label={`Copy WhatsApp number ${activeThread.waId}`}
                      />
                    </div>
                    <p className="truncate font-mono text-xs text-[var(--cw-muted)]">
                      {formatWhatsAppNumber(activeThread.waId)} ·{" "}
                      {activeThread.messageCount}{" "}
                      {activeThread.messageCount === 1 ? "message" : "messages"}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {activeThread.memory?.preferences.length ? (
                    <button
                      type="button"
                      onClick={() => setShowMemoryDetail((prev) => !prev)}
                      className="transition-transform active:scale-95"
                    >
                      <StatusBadge
                        label={`${activeThread.memory.preferences.length} memory ${
                          activeThread.memory.preferences.length === 1
                            ? "note"
                            : "notes"
                        }`}
                        tone="info"
                      />
                    </button>
                  ) : null}
                </div>
              </div>

              {/* Optional customer memory context bar */}
              {activeThread.memory &&
              (activeThread.memory.preferences.length > 0 ||
                activeThread.memory.summary) ? (
                <div className="shrink-0 border-b border-blue-200/70 bg-blue-50/75 px-4 py-2 text-xs text-blue-950 sm:px-5 dark:border-blue-400/20 dark:bg-blue-500/10 dark:text-blue-200">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 font-semibold text-blue-700 dark:text-blue-300">
                      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                      Customer context:
                    </span>
                    {(showMemoryDetail
                      ? activeThread.memory.preferences
                      : activeThread.memory.preferences.slice(0, 4)
                    ).map((pref) => (
                      <span
                        key={pref}
                        className="rounded-full border border-blue-200/80 bg-white px-2.5 py-0.5 text-[11px] font-medium text-blue-900 dark:border-blue-400/25 dark:bg-slate-900/70 dark:text-blue-200"
                      >
                        {pref}
                      </span>
                    ))}
                    {activeThread.memory.preferences.length > 4 ? (
                      <button
                        type="button"
                        onClick={() => setShowMemoryDetail((prev) => !prev)}
                        className="text-[11px] font-semibold text-blue-700 hover:underline dark:text-blue-300"
                      >
                        {showMemoryDetail
                          ? "Show less"
                          : `+${activeThread.memory.preferences.length - 4} more`}
                      </button>
                    ) : null}
                    {activeThread.memory.preferences.length === 0 &&
                    activeThread.memory.summary ? (
                      <span className="line-clamp-2 text-blue-900 dark:text-blue-200">
                        {activeThread.memory.summary}
                      </span>
                    ) : null}
                  </div>
                </div>
              ) : null}

              {/* Message timeline */}
              <div
                ref={messageScrollRef}
                onScroll={handleScrollContainer}
                className="scroll-contain scroll-thin flex-1 space-y-4 overflow-y-auto px-4 py-5 sm:px-6"
              >
                {activeThread.messages.map((msg, index) => {
                  const prev = activeThread.messages[index - 1];
                  const currentDay = formatDayKey(msg.created_at);
                  const prevDay = prev ? formatDayKey(prev.created_at) : null;
                  const showDateDivider = currentDay !== prevDay;
                  const normalizedRole = normalizeMessageRole(msg.role);
                  const msgKey = `${msg.wa_message_id ?? msg.created_at}-${index}`;
                  const messageText = msg.content || "(Empty message)";

                  return (
                    <div key={msgKey} className="space-y-3">
                      {showDateDivider ? (
                        <div className="flex justify-center">
                          <span className="rounded-full border border-[var(--cw-border)] bg-[var(--cw-surface)] px-3 py-0.5 text-[11px] font-medium text-[var(--cw-muted)] shadow-2xs">
                            <DayDividerLabel iso={msg.created_at} />
                          </span>
                        </div>
                      ) : null}

                      {normalizedRole === "system" ? (
                        <div className="flex justify-center">
                          <div className="max-w-lg rounded-xl border border-[var(--cw-border)] bg-[var(--cw-surface-subtle)] px-3.5 py-2 text-center text-xs text-[var(--cw-ink-secondary)]">
                            <p className="whitespace-pre-wrap break-words">
                              {msg.content || "(Empty system message)"}
                            </p>
                            <p className="mt-1 text-[10px] text-[var(--cw-muted)]">
                              {formatMessageTime(msg.created_at)}
                            </p>
                          </div>
                        </div>
                      ) : normalizedRole === "assistant" ? (
                        <div className="group flex justify-end gap-2">
                          <div className="self-center opacity-0 transition-opacity duration-150 group-focus-within:opacity-100 group-hover:opacity-100">
                            <CopyButton
                              value={messageText}
                              label="Copy assistant message"
                            />
                          </div>
                          <article
                            style={{ backgroundImage: "var(--cw-grad-brand)" }}
                            className="max-w-[85%] rounded-2xl rounded-tr-xs px-4 py-3 text-white shadow-sm sm:max-w-[75%]"
                          >
                            <div className="mb-1 flex items-center justify-between gap-4 text-[11px] text-blue-100">
                              <span className="inline-flex items-center gap-1 font-medium">
                                <Bot className="h-3 w-3" aria-hidden="true" />
                                AI Assistant
                              </span>
                              <time
                                dateTime={msg.created_at}
                                className="tabular-nums text-blue-100/85"
                              >
                                {formatMessageTime(msg.created_at)}
                              </time>
                            </div>
                            <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-white">
                              {messageText}
                            </p>
                          </article>
                        </div>
                      ) : (
                        <div className="group flex justify-start gap-2">
                          <article className="max-w-[85%] rounded-2xl rounded-tl-xs border border-[var(--cw-border)] bg-[var(--cw-surface)] px-4 py-3 text-[var(--cw-ink)] shadow-xs sm:max-w-[75%]">
                            <div className="mb-1 flex items-center justify-between gap-4 text-[11px] text-[var(--cw-muted)]">
                              <span className="inline-flex items-center gap-1 font-medium text-[var(--cw-ink-secondary)]">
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
                            <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-[var(--cw-ink)]">
                              {messageText}
                            </p>
                          </article>
                          <div className="self-center opacity-0 transition-opacity duration-150 group-focus-within:opacity-100 group-hover:opacity-100">
                            <CopyButton
                              value={messageText}
                              label="Copy customer message"
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {showScrollBottom ? (
                <button
                  type="button"
                  onClick={scrollToLatest}
                  aria-label="Scroll to latest messages"
                  className="cw-btn-gradient absolute bottom-14 right-5 inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-medium shadow-lg"
                >
                  <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Latest</span>
                </button>
              ) : null}

              {/* Read-only footer */}
              <div className="flex shrink-0 items-center justify-between gap-3 border-t border-[var(--cw-border)] bg-[var(--cw-surface)] px-4 py-2.5 text-xs text-[var(--cw-muted)] sm:px-5">
                <div className="flex items-center gap-2">
                  <Eye className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    Read-only inbox — replies are sent automatically by your
                    WhatsApp AI assistant.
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
