import type { ReactNode } from "react";

interface BrandLogoProps {
  variant?: "dark" | "light";
  compact?: boolean;
}

/**
 * ClientWeb geometric emblem and wordmark styled with royal-navy to indigo gradient accents.
 */
export function BrandLogo({
  variant = "dark",
  compact = false,
}: BrandLogoProps) {
  const titleColor = variant === "light" ? "text-white" : "text-[var(--cw-ink)]";
  const subtitleColor =
    variant === "light" ? "text-slate-300/80" : "text-[var(--cw-muted)]";

  return (
    <div className="flex items-center gap-3">
      <div
        style={{ backgroundImage: "var(--cw-grad-brand)" }}
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white shadow-sm ring-1 ${
          variant === "light"
            ? "ring-white/20"
            : "ring-blue-600/20 dark:ring-blue-400/25"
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
          <circle cx="9" cy="11.4" r="1.2" fill="#93C5FD" />
          <circle cx="12" cy="11.4" r="1.2" fill="#C7D2FE" />
          <circle cx="15" cy="11.4" r="1.2" fill="#93C5FD" />
        </svg>
      </div>
      {!compact && (
        <div className="min-w-0 leading-tight">
          <div className={`text-sm font-semibold tracking-tight ${titleColor}`}>
            Client
            <span
              className={
                variant === "light"
                  ? "text-blue-300"
                  : "text-blue-600 dark:text-blue-400"
              }
            >
              Web
            </span>
          </div>
          <div className={`text-[11px] font-medium ${subtitleColor}`}>
            WhatsApp AI Platform
          </div>
        </div>
      )}
    </div>
  );
}

export function Card({
  children,
  className = "",
  interactive = false,
}: {
  children: ReactNode;
  className?: string;
  interactive?: boolean;
}) {
  return (
    <section
      className={`${interactive ? "cw-card-interactive" : "cw-card"} ${className}`}
    >
      {children}
    </section>
  );
}
