"use client";

import { useSyncExternalStore } from "react";

export type ThemePreference = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark";

export const THEME_STORAGE_KEY = "clientweb_theme";

/**
 * Synchronous pre-paint script injected in RootLayout `<head>` so the initial
 * render reflects the user's persisted Light / Dark / Automatic preference with
 * zero wrong-theme flash and without reading request cookies at SSR time.
 */
export const THEME_INIT_SCRIPT = `(function(){try{var k="${THEME_STORAGE_KEY}";var s=window.localStorage.getItem(k);var p=(s==="light"||s==="dark"||s==="system")?s:"system";var d=p==="dark"||(p==="system"&&window.matchMedia("(prefers-color-scheme: dark)").matches);var r=document.documentElement;r.classList.toggle("dark",d);r.style.colorScheme=d?"dark":"light";r.dataset.themePreference=p;}catch(e){}})();`;

const listeners = new Set<() => void>();
let initialized = false;

interface ThemeSnapshot {
  preference: ThemePreference;
  resolvedTheme: ResolvedTheme;
}

const SERVER_SNAPSHOT: ThemeSnapshot = {
  preference: "system",
  resolvedTheme: "light",
};

let currentSnapshot: ThemeSnapshot = SERVER_SNAPSHOT;

function readPreferenceFromStorage(): ThemePreference {
  if (typeof window === "undefined") return "system";
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (raw === "light" || raw === "dark" || raw === "system") {
      return raw;
    }
  } catch {
    // Ignore restricted storage environments.
  }
  return "system";
}

function resolveThemeValue(preference: ThemePreference): ResolvedTheme {
  if (preference === "light" || preference === "dark") {
    return preference;
  }
  if (typeof window === "undefined") {
    return "light";
  }
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

function applyThemeToDocument(
  preference: ThemePreference,
  resolved: ResolvedTheme,
) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.classList.toggle("dark", resolved === "dark");
  root.style.colorScheme = resolved;
  root.dataset.themePreference = preference;
}

function refreshSnapshot(notify = true) {
  const preference = readPreferenceFromStorage();
  const resolvedTheme = resolveThemeValue(preference);
  applyThemeToDocument(preference, resolvedTheme);

  if (
    currentSnapshot.preference !== preference ||
    currentSnapshot.resolvedTheme !== resolvedTheme
  ) {
    currentSnapshot = { preference, resolvedTheme };
    if (notify) {
      listeners.forEach((listener) => listener());
    }
  }
}

function ensureClientListeners() {
  if (initialized || typeof window === "undefined") return;
  initialized = true;

  refreshSnapshot(false);

  const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
  const handleMediaChange = () => {
    refreshSnapshot(true);
  };
  const handleStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === THEME_STORAGE_KEY) {
      refreshSnapshot(true);
    }
  };

  if (typeof mediaQuery.addEventListener === "function") {
    mediaQuery.addEventListener("change", handleMediaChange);
  }
  window.addEventListener("storage", handleStorage);
}

function subscribeTheme(listener: () => void) {
  ensureClientListeners();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getClientSnapshot(): ThemeSnapshot {
  ensureClientListeners();
  return currentSnapshot;
}

function getServerSnapshot(): ThemeSnapshot {
  return SERVER_SNAPSHOT;
}

export function setThemePreference(nextPreference: ThemePreference) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, nextPreference);
  } catch {
    // Ignore storage write errors cleanly.
  }
  refreshSnapshot(true);
}

/**
 * Hydration-safe subscription to the active Light / Dark / Automatic theme state.
 */
export function useTheme() {
  const snapshot = useSyncExternalStore(
    subscribeTheme,
    getClientSnapshot,
    getServerSnapshot,
  );
  const hydrated = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );

  return {
    preference: snapshot.preference,
    resolvedTheme: snapshot.resolvedTheme,
    hydrated,
    setTheme: setThemePreference,
  };
}
