import { format } from "date-fns";
import { lastNDays, parseKey } from "./dates";
import { daySeries } from "./analytics";
import { categoryBreakdown } from "./analytics";
import type { Category, Session } from "./types";

export function lastNDaysSeries(
  sessions: Session[],
  days: number,
  end: Date = new Date(),
): { date: string; label: string; minutes: number }[] {
  const keys = lastNDays(days, end);
  const series = daySeries([], sessions, keys);
  return series.map((point) => ({
    date: point.date,
    label: format(parseKey(point.date), days > 14 ? "MMM d" : "EEE d"),
    minutes: point.totalMinutes,
  }));
}

/** Breakdown that ignores tasks (used on the learning page). */
export function learningBreakdown(sessions: Session[], categories: Category[]) {
  return categoryBreakdown(sessions, [], categories);
}

export function ulid(): string {
  return `res_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

export { daySeries };
export { categoryBreakdown };
