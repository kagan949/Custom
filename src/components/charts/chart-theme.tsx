"use client";

import { useEffect, useState } from "react";
import { useThemeStore } from "@/store/theme-store";

export interface ChartPalette {
  series: string[];
  text: string;
  grid: string;
  card: string;
  border: string;
  accent: string;
  success: string;
  warning: string;
  destructive: string;
  info: string;
  muted: string;
}

const FALLBACK: ChartPalette = {
  series: ["#7C5CFC", "#2FA37F", "#F0962A", "#E4557F", "#3B82F6", "#7BA84A"],
  text: "#6B7280",
  grid: "#E8E5E0",
  card: "#FFFFFF",
  border: "#E0DDD8",
  accent: "#7C5CFC",
  success: "#2FA37F",
  warning: "#F0962A",
  destructive: "#DC4A4A",
  info: "#3B82F6",
  muted: "#9CA3AF",
};

function readVar(name: string, fallback: string): string {
  if (typeof window === "undefined") return fallback;
  const raw = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return raw ? `hsl(${raw})` : fallback;
}

/** Resolves the CSS design tokens into concrete colors for charting libraries. */
export function useChartPalette(): ChartPalette {
  const resolved = useThemeStore((s) => s.resolved);
  const [palette, setPalette] = useState<ChartPalette>(FALLBACK);

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      setPalette({
        series: [1, 2, 3, 4, 5, 6].map((i) =>
          readVar(`--chart-${i}`, FALLBACK.series[i - 1]),
        ),
        text: readVar("--muted-foreground", FALLBACK.text),
        grid: readVar("--grid", FALLBACK.grid),
        card: readVar("--card", FALLBACK.card),
        border: readVar("--border", FALLBACK.border),
        accent: readVar("--accent", FALLBACK.accent),
        success: readVar("--success", FALLBACK.success),
        warning: readVar("--warning", FALLBACK.warning),
        destructive: readVar("--destructive", FALLBACK.destructive),
        info: readVar("--info", FALLBACK.info),
        muted: readVar("--muted-foreground", FALLBACK.muted),
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [resolved]);

  return palette;
}
