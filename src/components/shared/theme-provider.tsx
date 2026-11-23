"use client";

import { useEffect } from "react";
import {
  THEME_STORAGE_KEY,
  applyTheme,
  resolveTheme,
  useThemeStore,
  type ThemeMode,
} from "@/store/theme-store";

/**
 * Applies the persisted theme on mount and follows OS changes while in "system".
 * The blocking script in the root layout already prevents a flash of wrong theme.
 */
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const setResolved = useThemeStore((s) => s.setResolved);

  useEffect(() => {
    let stored: ThemeMode = "system";
    try {
      stored = (localStorage.getItem(THEME_STORAGE_KEY) as ThemeMode) || "system";
    } catch {
      stored = "system";
    }
    const resolved = resolveTheme(stored);
    applyTheme(resolved);
    useThemeStore.setState({ theme: stored, resolved });

    const mql = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => {
      const current = useThemeStore.getState().theme;
      if (current !== "system") return;
      const next = systemResolved();
      applyTheme(next);
      setResolved(next);
    };
    function systemResolved() {
      return mql.matches ? "dark" : "light";
    }
    mql.addEventListener("change", onChange);
    return () => mql.removeEventListener("change", onChange);
  }, [setResolved]);

  return <>{children}</>;
}
