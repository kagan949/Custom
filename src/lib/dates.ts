import {
  addDays,
  addMonths,
  addWeeks,
  addYears,
  differenceInCalendarDays,
  endOfMonth,
  endOfYear,
  format,
  getISOWeek,
  getISOWeekYear,
  isSameMonth,
  parseISO,
  startOfWeek,
  startOfYear,
  subDays,
} from "date-fns";

export const ISO_DATE = "yyyy-MM-dd";

/** Active locale of the app: en-US week formatting, Monday-first weeks. */
export const WEEK_OPTS = { weekStartsOn: 1 as const, locale: undefined };

export function todayKey(): string {
  return format(new Date(), ISO_DATE);
}

export function dateKey(date: Date): string {
  return format(date, ISO_DATE);
}

export function parseKey(key: string): Date {
  return parseISO(`${key.slice(0, 10)}T00:00:00`);
}

export function safeDate(key: string | null | undefined): Date {
  if (!key) return new Date();
  const d = parseKey(key);
  return Number.isNaN(d.getTime()) ? new Date() : d;
}

/* ------------------------------- period keys ------------------------------- */

export function yearKey(date: Date = new Date()): string {
  return format(date, "yyyy");
}

export function monthKey(date: Date = new Date()): string {
  return format(date, "yyyy-MM");
}

/** ISO week key, e.g. 2026-W12 */
export function weekKey(date: Date = new Date()): string {
  const week = getISOWeek(date).toString().padStart(2, "0");
  return `${getISOWeekYear(date)}-W${week}`;
}

export function weekRange(key: string): { start: Date; end: Date } {
  const [yearStr, weekStr] = key.split("-W");
  const year = Number(yearStr);
  const week = Number(weekStr);
  // Jan 4th is always in ISO week 1
  const jan4 = new Date(year, 0, 4);
  const week1Start = startOfWeek(jan4, WEEK_OPTS);
  const start = addDays(week1Start, (week - 1) * 7);
  return { start, end: addDays(start, 6) };
}

export function monthRange(key: string): { start: Date; end: Date } {
  const [y, m] = key.split("-").map(Number);
  const start = new Date(y, m - 1, 1);
  return { start, end: endOfMonth(start) };
}

export function yearRange(key: string): { start: Date; end: Date } {
  const y = Number(key);
  return { start: startOfYear(new Date(y, 0, 1)), end: endOfYear(new Date(y, 0, 1)) };
}

export function periodRange(horizon: "yearly" | "monthly" | "weekly", key: string) {
  if (horizon === "yearly") return yearRange(key);
  if (horizon === "monthly") return monthRange(key);
  return weekRange(key);
}

export function shiftPeriod(
  horizon: "yearly" | "monthly" | "weekly" | "day",
  key: string,
  delta: number,
): string {
  if (horizon === "yearly") return yearKey(addYears(yearRange(key).start, delta));
  if (horizon === "monthly") return monthKey(addMonths(monthRange(key).start, delta));
  if (horizon === "weekly") return weekKey(addWeeks(weekRange(key).start, delta));
  return dateKey(addDays(parseKey(key), delta));
}

export function periodLabel(horizon: "yearly" | "monthly" | "weekly" | "day", key: string): string {
  if (horizon === "yearly") return key;
  if (horizon === "monthly") return format(monthRange(key).start, "MMMM yyyy");
  if (horizon === "weekly") {
    const { start, end } = weekRange(key);
    const sameMonth = isSameMonth(start, end);
    return sameMonth
      ? `${format(start, "MMM d")} – ${format(end, "d, yyyy")}`
      : `${format(start, "MMM d")} – ${format(end, "MMM d, yyyy")}`;
  }
  return format(parseKey(key), "EEEE, MMM d");
}

/** Key of the parent period that contains the given key. */
export function parentKeys(date: Date) {
  return { year: yearKey(date), month: monthKey(date), week: weekKey(date), day: dateKey(date) };
}

export function daysInPeriod(horizon: "yearly" | "monthly" | "weekly", key: string): Date[] {
  const { start, end } = periodRange(horizon, key);
  const days: Date[] = [];
  let cursor = start;
  while (cursor <= end) {
    days.push(cursor);
    cursor = addDays(cursor, 1);
  }
  return days;
}

export function daysBetweenKeys(from: string, to: string): number {
  return differenceInCalendarDays(parseKey(to), parseKey(from));
}

export function isToday(key: string): boolean {
  return key?.slice(0, 10) === todayKey();
}

export function isPastKey(key: string): boolean {
  return key?.slice(0, 10) < todayKey();
}

export function isFutureKey(key: string): boolean {
  return key?.slice(0, 10) > todayKey();
}

/** Monday-first calendar grid of 6 weeks for a month (keeps layout stable). */
export function monthGrid(key: string): Date[] {
  const { start } = monthRange(key);
  const gridStart = startOfWeek(start, WEEK_OPTS);
  return Array.from({ length: 42 }, (_, i) => addDays(gridStart, i));
}

/** Human label for periods shown in tabs/headers. */
export function shortPeriodLabel(
  horizon: "yearly" | "monthly" | "weekly" | "day",
  key: string,
): string {
  if (horizon === "yearly") return key;
  if (horizon === "monthly") return format(monthRange(key).start, "MMM yyyy");
  if (horizon === "weekly") return weekKeyLabel(key);
  return format(parseKey(key), "MMM d");
}

export function weekKeyLabel(key: string): string {
  return `Week ${Number(key.split("-W")[1])} · ${key.split("-")[0]}`;
}

/** The last N days ending today, oldest first. */
export function lastNDays(n: number, end: Date = new Date()): string[] {
  return Array.from({ length: n }, (_, i) => dateKey(subDays(end, n - 1 - i)));
}

export function relativeDayLabel(key: string): string {
  const diff = daysBetweenKeys(todayKey(), key);
  if (diff === 0) return "Today";
  if (diff === 1) return "Tomorrow";
  if (diff === -1) return "Yesterday";
  return format(parseKey(key), "MMM d");
}
