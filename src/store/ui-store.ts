"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { GoalHorizon } from "@/lib/types";
import { dateKey, monthKey, weekKey, yearKey } from "@/lib/dates";

export interface QuickAddState {
  open: boolean;
  mode: "task" | "goal";
  presetGoalId?: string | null;
  presetDate?: string;
}

interface UIState {
  sidebarOpen: boolean;
  sidebarCollapsed: boolean;
  quickAdd: QuickAddState;
  commandOpen: boolean;
  // planning anchors, remembered per horizon
  yearAnchor: string;
  monthAnchor: string;
  weekAnchor: string;
  dayAnchor: string;
  goalsHorizon: GoalHorizon;
  setSidebarOpen: (open: boolean) => void;
  toggleSidebar: () => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  openQuickAdd: (mode?: "task" | "goal", preset?: Partial<QuickAddState>) => void;
  setQuickAddMode: (mode: "task" | "goal") => void;
  closeQuickAdd: () => void;
  setCommandOpen: (open: boolean) => void;
  setYearAnchor: (key: string) => void;
  setMonthAnchor: (key: string) => void;
  setWeekAnchor: (key: string) => void;
  setDayAnchor: (key: string) => void;
  setGoalsHorizon: (h: GoalHorizon) => void;
}

const today = new Date();

export const useUIStore = create<UIState>()(
  persist(
    (set) => ({
      sidebarOpen: false,
      sidebarCollapsed: false,
      quickAdd: { open: false, mode: "task" },
      commandOpen: false,
      yearAnchor: yearKey(today),
      monthAnchor: monthKey(today),
      weekAnchor: weekKey(today),
      dayAnchor: dateKey(today),
      goalsHorizon: "yearly",
      setSidebarOpen: (open) => set({ sidebarOpen: open }),
      toggleSidebar: () => set((s) => ({ sidebarOpen: !s.sidebarOpen })),
      setSidebarCollapsed: (collapsed) => set({ sidebarCollapsed: collapsed }),
      openQuickAdd: (mode = "task", preset) =>
        set({ quickAdd: { open: true, mode, ...preset } }),
      setQuickAddMode: (mode) =>
        set((s) => ({ quickAdd: { ...s.quickAdd, mode } })),
      closeQuickAdd: () =>
        set((s) => ({ quickAdd: { ...s.quickAdd, open: false } })),
      setCommandOpen: (open) => set({ commandOpen: open }),
      setYearAnchor: (key) => set({ yearAnchor: key }),
      setMonthAnchor: (key) => set({ monthAnchor: key }),
      setWeekAnchor: (key) => set({ weekAnchor: key }),
      setDayAnchor: (key) => set({ dayAnchor: key }),
      setGoalsHorizon: (h) => set({ goalsHorizon: h }),
    }),
    {
      name: "ascend-ui",
      partialize: (s) => ({
        sidebarCollapsed: s.sidebarCollapsed,
        goalsHorizon: s.goalsHorizon,
      }),
    },
  ),
);
