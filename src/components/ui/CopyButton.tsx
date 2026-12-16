"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy, XCircle } from "lucide-react";

interface CopyButtonProps {
  value: string;
  label: string;
  showText?: boolean;
  className?: string;
}

/**
 * Accessible copy-to-clipboard button with live status announcement and
 * non-color icon feedback.
 */
export function CopyButton({
  value,
  label,
  showText = false,
  className = "",
}: CopyButtonProps) {
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");
  const [announcement, setAnnouncement] = useState("");
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastMsgRef = useRef("");

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  async function handleCopy() {
    if (!value) return;
    if (timerRef.current) clearTimeout(timerRef.current);

    let ok = false;
    try {
      await navigator.clipboard.writeText(value);
      ok = true;
    } catch {
      ok = false;
    }

    let message = ok ? "Copied" : "Copy failed";
    if (message === lastMsgRef.current) {
      message = `${message}\u00A0`;
    }
    lastMsgRef.current = message;

    setStatus(ok ? "copied" : "failed");
    setAnnouncement(message);

    timerRef.current = setTimeout(() => {
      setStatus("idle");
      setAnnouncement("");
    }, 2000);
  }

  return (
    <span className="relative inline-flex items-center">
      <button
        type="button"
        onClick={handleCopy}
        aria-label={label}
        className={`inline-flex min-h-8 min-w-8 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 ${className}`}
      >
        {status === "copied" ? (
          <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
        ) : status === "failed" ? (
          <XCircle className="h-3.5 w-3.5 text-rose-600" aria-hidden="true" />
        ) : (
          <Copy className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
        )}
        {showText ? (
          <span>
            {status === "copied"
              ? "Copied"
              : status === "failed"
                ? "Failed"
                : "Copy"}
          </span>
        ) : null}
      </button>
      <span role="status" className="sr-only">
        {announcement}
      </span>
    </span>
  );
}
