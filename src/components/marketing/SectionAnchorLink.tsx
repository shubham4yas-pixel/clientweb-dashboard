"use client";

import { useEffect, type MouseEvent, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

function getAnchorId(href: string): string | null {
  const hashIndex = href.indexOf("#");
  if (hashIndex === -1) return null;
  const pathPart = href.slice(0, hashIndex);
  if (pathPart !== "" && pathPart !== "/") return null;
  const fragment = href.slice(hashIndex + 1).trim();
  return fragment.length > 0 ? decodeURIComponent(fragment) : null;
}

function getStickyHeaderOffset(target: HTMLElement): number {
  const header = document.querySelector<HTMLElement>("header");
  const headerHeight = header ? header.getBoundingClientRect().height : 64;
  const scrollMargin =
    Number.parseFloat(window.getComputedStyle(target).scrollMarginTop || "0") ||
    0;
  return Math.max(headerHeight + 16, scrollMargin, 80);
}

export function scrollToSectionById(
  id: string,
  options?: { focusTarget?: boolean },
): boolean {
  const target = document.getElementById(id);
  if (!target) return false;

  const prefersReducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;
  const offset = getStickyHeaderOffset(target);
  const targetTop = Math.max(
    0,
    target.getBoundingClientRect().top + window.scrollY - offset,
  );

  if (Math.abs(targetTop - window.scrollY) >= 2) {
    window.scrollTo({
      top: targetTop,
      behavior: prefersReducedMotion ? "auto" : "smooth",
    });
  }

  if (options?.focusTarget && typeof target.focus === "function") {
    target.focus({ preventScroll: true });
  }

  return true;
}

interface SectionAnchorLinkProps {
  href: string;
  className?: string;
  children: ReactNode;
  onClick?: (event: MouseEvent<HTMLAnchorElement>) => void;
}

/**
 * Reliable anchor link for marketing section targets (`/#book-demo`, etc.).
 * Handles same-page re-clicks (even when `#book-demo` is already in the URL),
 * waits for mobile menu collapse before measuring sticky header height, and
 * delegates cross-route navigation to Next.js `<Link>`.
 */
export function SectionAnchorLink({
  href,
  className,
  children,
  onClick,
}: SectionAnchorLinkProps) {
  const pathname = usePathname();

  function handleClick(event: MouseEvent<HTMLAnchorElement>) {
    onClick?.(event);

    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }

    const targetId = getAnchorId(href);
    if (!targetId || pathname !== "/") {
      return;
    }

    const target = document.getElementById(targetId);
    if (!target) {
      return;
    }

    event.preventDefault();
    const isKeyboardActivation = event.detail === 0;
    const nextHash = `#${encodeURIComponent(targetId)}`;

    if (window.location.hash !== nextHash) {
      window.history.pushState(
        null,
        "",
        `${window.location.pathname}${window.location.search}${nextHash}`,
      );
    }

    // Wait two animation frames so any closing mobile menu collapses before measuring header height.
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        scrollToSectionById(targetId, { focusTarget: isKeyboardActivation });
      });
    });
  }

  return (
    <Link href={href} scroll className={className} onClick={handleClick}>
      {children}
    </Link>
  );
}

/**
 * Ensures direct visits (`/#book-demo`) and cross-page transitions (`/contact` -> `/#book-demo`)
 * smoothly position the target section below the sticky header.
 */
export function HashScrollHandler() {
  const pathname = usePathname();

  useEffect(() => {
    if (pathname !== "/") return;

    function syncHashScroll() {
      const rawHash = window.location.hash;
      if (!rawHash || rawHash.length <= 1) return;
      const targetId = decodeURIComponent(rawHash.slice(1));
      if (!targetId) return;

      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => {
          scrollToSectionById(targetId);
        });
      });
    }

    syncHashScroll();
    window.addEventListener("hashchange", syncHashScroll);
    return () => window.removeEventListener("hashchange", syncHashScroll);
  }, [pathname]);

  return null;
}
