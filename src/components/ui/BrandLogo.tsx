import type { ReactNode } from "react";

interface BrandLogoProps {
  variant?: "dark" | "light";
  compact?: boolean;
}

/**
 * ClientWeb geometric emblem and wordmark.
 */
export function BrandLogo({
  variant = "dark",
  compact = false,
}: BrandLogoProps) {
  const titleColor = variant === "light" ? "text-white" : "text-slate-900";
  const subtitleColor =
    variant === "light" ? "text-slate-400" : "text-slate-500";

  return (
    <div className="flex items-center gap-3">
      <div
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${
          variant === "light"
            ? "border-blue-400/30 bg-blue-600/20 text-blue-300 shadow-xs"
            : "border-blue-600/20 bg-[#0B1528] text-white shadow-xs"
        }`}
        aria-hidden="true"
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M12 3C7.029 3 3 6.746 3 11.368c0 2.094.828 4.008 2.2 5.475L4.1 20.6a.6.6 0 0 0 .777.742l4.088-1.503A9.58 9.58 0 0 0 12 19.736c4.971 0 9-3.746 9-8.368S16.971 3 12 3Z"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          <circle cx="9" cy="11.4" r="1.15" fill="#60A5FA" />
          <circle cx="12" cy="11.4" r="1.15" fill="#93C5FD" />
          <circle cx="15" cy="11.4" r="1.15" fill="#60A5FA" />
        </svg>
      </div>
      {!compact && (
        <div className="min-w-0 leading-tight">
          <div className={`text-sm font-semibold tracking-tight ${titleColor}`}>
            ClientWeb
          </div>
          <div className={`text-[11px] font-medium ${subtitleColor}`}>
            WhatsApp AI SaaS
          </div>
        </div>
      )}
    </div>
  );
}

export function Card({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] ${className}`}
    >
      {children}
    </section>
  );
}
