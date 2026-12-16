import type { ReactNode } from "react";

export type BrandLogoVariant = "dark" | "light" | "mono";
export type BrandMarkVariant = BrandLogoVariant | "tile";

interface BrandMarkProps {
  variant?: BrandMarkVariant;
  size?: number;
  className?: string;
  onLightSurface?: boolean;
}

/**
 * Centralized geometric ClientWeb emblem:
 * An open architectural "C" portal bridged to a steady connection node,
 * designed without gradients or AI clichés so it stays legible at 16px and in monochrome.
 */
export function BrandMark({
  variant = "dark",
  size = 36,
  className = "",
  onLightSurface = false,
}: BrandMarkProps) {
  if (variant === "tile") {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`shrink-0 ${className}`}
        aria-hidden="true"
      >
        <rect width="36" height="36" rx="9" fill="#0B1B3D" />
        <rect
          x="0.75"
          y="0.75"
          width="34.5"
          height="34.5"
          rx="8.25"
          stroke="#2563EB"
          strokeOpacity="0.35"
          strokeWidth="1.5"
        />
        <path
          d="M21.4 11.1A8.8 8.8 0 1 0 21.4 24.9"
          stroke="#FFFFFF"
          strokeWidth="3.2"
          strokeLinecap="round"
        />
        <path
          d="M16.5 18C16.5 14.9 19 12.4 22.1 12.4C25.2 12.4 27.7 14.9 27.7 18C27.7 21.1 25.2 23.6 22.1 23.6"
          stroke="#60A5FA"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
        <circle cx="22.1" cy="18" r="2.2" fill="#93C5FD" />
      </svg>
    );
  }

  const primaryStroke =
    variant === "mono"
      ? "currentColor"
      : onLightSurface
        ? "#0B1B3D"
        : variant === "light"
          ? "#FFFFFF"
          : undefined;

  const secondaryStroke =
    variant === "mono"
      ? "currentColor"
      : onLightSurface
        ? "#2563EB"
        : variant === "light"
          ? "#60A5FA"
          : "#2563EB";

  const nodeFill =
    variant === "mono"
      ? "currentColor"
      : onLightSurface
        ? "#2563EB"
        : variant === "light"
          ? "#93C5FD"
          : "#2563EB";

  const containerStyle =
    variant === "mono"
      ? "border-current/20 text-current"
      : onLightSurface
        ? "border-slate-200/90 bg-white shadow-xs"
        : variant === "light"
          ? "border-white/15 bg-[#0D1E45] shadow-xs"
          : "border-slate-200/90 bg-white shadow-xs dark:border-[#243659] dark:bg-[#0D1E45]";

  return (
    <span
      style={{ width: size, height: size }}
      className={`inline-flex shrink-0 items-center justify-center rounded-xl border ${containerStyle} ${className}`}
      aria-hidden="true"
    >
      <svg
        width={Math.round(size * 0.72)}
        height={Math.round(size * 0.72)}
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M19.8 8.6A9.2 9.2 0 1 0 19.8 23.4"
          stroke={primaryStroke ?? "currentColor"}
          className={
            !onLightSurface && variant === "dark"
              ? "text-[#0B1B3D] dark:text-white"
              : undefined
          }
          strokeWidth="3.3"
          strokeLinecap="round"
        />
        <path
          d="M14.5 16C14.5 12.7 17.2 10 20.5 10C23.8 10 26.5 12.7 26.5 16C26.5 19.3 23.8 22 20.5 22"
          stroke={secondaryStroke}
          strokeOpacity={variant === "mono" ? 0.65 : 1}
          strokeWidth="2.9"
          strokeLinecap="round"
        />
        <circle
          cx="20.5"
          cy="16"
          r="2.25"
          fill={nodeFill}
        />
      </svg>
    </span>
  );
}

interface BrandLogoProps {
  variant?: BrandLogoVariant;
  compact?: boolean;
  showSubtitle?: boolean;
  onLightSurface?: boolean;
}

/**
 * Primary ClientWeb brand lockup pairing the centralized geometric emblem
 * with a clean typographic wordmark across light, dark, and monochrome contexts.
 */
export function BrandLogo({
  variant = "dark",
  compact = false,
  showSubtitle = false,
  onLightSurface = false,
}: BrandLogoProps) {
  const titleColor =
    variant === "mono"
      ? "text-current"
      : onLightSurface
        ? "text-[#0F172A]"
        : variant === "light"
          ? "text-white"
          : "text-[var(--cw-ink)]";

  const accentColor =
    variant === "mono"
      ? "opacity-75"
      : onLightSurface
        ? "text-[#2563EB]"
        : variant === "light"
          ? "text-blue-300"
          : "text-[#2563EB] dark:text-[#60A5FA]";

  const subtitleColor =
    variant === "mono"
      ? "opacity-70"
      : onLightSurface
        ? "text-[#475569]"
        : variant === "light"
          ? "text-slate-300/85"
          : "text-[var(--cw-muted)]";

  return (
    <div className="flex items-center gap-2.5">
      <BrandMark variant={variant} size={34} onLightSurface={onLightSurface} />
      {!compact && (
        <div className="min-w-0 leading-tight">
          <div
            className={`text-[15px] font-semibold tracking-[-0.025em] ${titleColor}`}
          >
            Client<span className={accentColor}>Web</span>
          </div>
          {showSubtitle ? (
            <div className={`text-[11px] font-medium ${subtitleColor}`}>
              Customer Operations Platform
            </div>
          ) : null}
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
