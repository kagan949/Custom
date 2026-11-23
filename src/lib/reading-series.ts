import { format } from "date-fns";
import { lastNDays, parseKey } from "./dates";
import { daySeries } from "./analytics";
import type { Session } from "./types";

/** Minutes-per-day series for a filtered subset of sessions. */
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

export { daySeries };
