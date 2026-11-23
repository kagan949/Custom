"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { SessionKind } from "@/lib/types";

export const POMODORO_PRESETS = {
  "25/5": { work: 25, break: 5, label: "Classic 25/5" },
  "50/10": { work: 50, break: 10, label: "Deep 50/10" },
  "90/15": { work: 90, break: 15, label: "Ultradian 90/15" },
} as const;

export type PresetKey = keyof typeof POMODORO_PRESETS;

export type TimerPhase = "work" | "break";
export type TimerStatus = "idle" | "running" | "paused";

interface TimerState {
  status: TimerStatus;
  mode: SessionKind;
  preset: PresetKey | "custom";
  customMinutes: number;
  phase: TimerPhase;
  /** seconds remaining in the current phase */
  remaining: number;
  /** epoch ms when the phase should end (used for drift-free ticking) */
  endsAt: number | null;
  completedPomodoros: number;
  title: string;
  categoryId: string | null;
  bookId: string | null;
  topicId: string | null;
  /** stopwatch elapsed in seconds */
  elapsed: number;
  startedAt: string | null;
  autoStartBreak: boolean;
  soundEnabled: boolean;

  setMode: (mode: SessionKind) => void;
  setPreset: (preset: PresetKey | "custom") => void;
  setCustomMinutes: (minutes: number) => void;
  setTitle: (title: string) => void;
  setCategoryId: (id: string | null) => void;
  setBookId: (id: string | null) => void;
  setTopicId: (id: string | null) => void;
  setAutoStartBreak: (value: boolean) => void;
  setSoundEnabled: (value: boolean) => void;
  start: () => void;
  pause: () => void;
  resume: () => void;
  reset: () => void;
  tick: () => void;
  skipPhase: () => void;
  /** called after a work phase ends — returns the elapsed minutes for logging */
  completePhase: () => { minutes: number; kind: SessionKind; phase: TimerPhase } | null;
  resetSession: () => void;
}

function durationFor(mode: SessionKind, preset: PresetKey | "custom", customMinutes: number) {
  if (mode === "stopwatch") return 0;
  if (mode === "reading") return 30 * 60;
  if (mode === "learning") return 45 * 60;
  if (mode === "focus") return POMODORO_PRESETS[preset as PresetKey]?.work
    ? POMODORO_PRESETS[preset as PresetKey].work * 60
    : customMinutes * 60;
  return customMinutes * 60;
}

export const useTimerStore = create<TimerState>()(
  persist(
    (set, get) => ({
      status: "idle",
      mode: "focus",
      preset: "25/5",
      customMinutes: 25,
      phase: "work",
      remaining: 25 * 60,
      endsAt: null,
      completedPomodoros: 0,
      title: "",
      categoryId: null,
      bookId: null,
      topicId: null,
      elapsed: 0,
      startedAt: null,
      autoStartBreak: false,
      soundEnabled: true,

      setMode: (mode) => {
        const { preset, customMinutes } = get();
        set({
          mode,
          status: "idle",
          phase: "work",
          remaining: durationFor(mode, preset, customMinutes),
          endsAt: null,
          elapsed: 0,
          startedAt: null,
        });
      },
      setPreset: (preset) => {
        const { mode, customMinutes } = get();
        set({
          preset,
          status: "idle",
          phase: "work",
          remaining: durationFor(mode, preset, customMinutes),
          endsAt: null,
        });
      },
      setCustomMinutes: (minutes) => {
        const clamped = Math.min(600, Math.max(1, Math.round(minutes)));
        set({ customMinutes: clamped });
        if (get().status === "idle") {
          set({ remaining: durationFor(get().mode, get().preset, clamped) });
        }
      },
      setTitle: (title) => set({ title }),
      setCategoryId: (categoryId) => set({ categoryId }),
      setBookId: (bookId) => set({ bookId }),
      setTopicId: (topicId) => set({ topicId }),
      setAutoStartBreak: (autoStartBreak) => set({ autoStartBreak }),
      setSoundEnabled: (soundEnabled) => set({ soundEnabled }),

      start: () => {
        const { mode, preset, customMinutes, phase } = get();
        const seconds =
          mode === "stopwatch"
            ? 0
            : get().remaining > 0
              ? get().remaining
              : durationFor(mode, preset, customMinutes);
        set({
          status: "running",
          remaining: seconds,
          endsAt: mode === "stopwatch" ? null : Date.now() + seconds * 1000,
          elapsed: mode === "stopwatch" ? get().elapsed : 0,
          startedAt: get().startedAt ?? new Date().toISOString(),
          phase,
        });
      },
      pause: () => {
        const { endsAt, remaining, status } = get();
        if (status !== "running") return;
        const left = endsAt ? Math.max(0, Math.round((endsAt - Date.now()) / 1000)) : remaining;
        set({ status: "paused", remaining: left, endsAt: null });
      },
      resume: () => {
        const { remaining, mode } = get();
        set({
          status: "running",
          endsAt: mode === "stopwatch" ? null : Date.now() + remaining * 1000,
        });
      },
      reset: () => {
        const { mode, preset, customMinutes } = get();
        set({
          status: "idle",
          phase: "work",
          remaining: durationFor(mode, preset, customMinutes),
          endsAt: null,
          elapsed: 0,
          startedAt: null,
        });
      },
      tick: () => {
        const { status, mode, endsAt } = get();
        if (status !== "running") return;
        if (mode === "stopwatch") {
          set({ elapsed: get().elapsed + 1 });
          return;
        }
        if (!endsAt) return;
        const left = Math.max(0, Math.round((endsAt - Date.now()) / 1000));
        set({ remaining: left });
      },
      skipPhase: () => {
        const { preset, phase } = get();
        if (phase === "work") {
          const presetCfg = POMODORO_PRESETS[preset as PresetKey];
          const breakSeconds = presetCfg ? presetCfg.break * 60 : 5 * 60;
          set({
            phase: "break",
            remaining: breakSeconds,
            status: "idle",
            endsAt: null,
          });
        } else {
          const { mode, customMinutes } = get();
          set({
            phase: "work",
            remaining: durationFor(mode, preset, customMinutes),
            status: "idle",
            endsAt: null,
          });
        }
      },
      completePhase: () => {
        const { phase, mode, preset, customMinutes } = get();
        const presetCfg = POMODORO_PRESETS[preset as PresetKey];
        if (phase === "break") {
          set({
            phase: "work",
            remaining: durationFor(mode, preset, customMinutes),
            status: "idle",
            endsAt: null,
            completedPomodoros: get().completedPomodoros + 1,
          });
          return null;
        }
        const minutes = Math.round(
          (mode === "focus" && presetCfg
            ? presetCfg.work
            : mode === "reading"
              ? 30
              : mode === "learning"
                ? 45
                : customMinutes) || 1,
        );
        const breakSeconds = presetCfg ? presetCfg.break * 60 : 5 * 60;
        set({
          phase: "break",
          remaining: breakSeconds,
          status: "idle",
          endsAt: null,
          completedPomodoros: get().completedPomodoros + 1,
        });
        return { minutes, kind: mode, phase };
      },
      resetSession: () =>
        set({ completedPomodoros: 0, elapsed: 0, startedAt: null, title: "" }),
    }),
    {
      name: "ascend-timer",
      partialize: (s) => ({
        mode: s.mode,
        preset: s.preset,
        customMinutes: s.customMinutes,
        autoStartBreak: s.autoStartBreak,
        soundEnabled: s.soundEnabled,
        completedPomodoros: s.completedPomodoros,
      }),
    },
  ),
);
