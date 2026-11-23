import {
  addDays,
  differenceInCalendarDays,
  eachMonthOfInterval,
  eachWeekOfInterval,
  format,
  isWithinInterval,
  startOfWeek,
} from "date-fns";
import {
  WEEK_OPTS,
  dateKey,
  lastNDays,
  monthKey,
  monthRange,
  parseKey,
  periodRange,
  weekKey,
  weekRange,
  yearKey,
  yearRange,
} from "./dates";
import type {
  Achievement,
  Book,
  Category,
  Goal,
  JournalEntry,
  LearningTopic,
  Session,
  Task,
} from "./types";
import { computeGoalProgress } from "./repo";

export interface AnalyticsData {
  tasks: Task[];
  sessions: Session[];
  goals: Goal[];
  books: Book[];
  topics: LearningTopic[];
  achievements: Achievement[];
  journal: JournalEntry[];
  categories: Category[];
}

export type RangeKey = "weekly" | "monthly" | "yearly";

/* --------------------------------- helpers -------------------------------- */

export function inRange(day: string, from: Date, to: Date): boolean {
  const d = parseKey(day);
  return isWithinInterval(d, { start: from, end: to });
}

export function minutesInRange(sessions: Session[], from: Date, to: Date, kinds?: Session["kind"][]) {
  return sessions.reduce(
    (sum, s) =>
      inRange(s.date, from, to) && (!kinds || kinds.includes(s.kind)) ? sum + s.minutes : sum,
    0,
  );
}

export function tasksInRange(tasks: Task[], from: Date, to: Date) {
  return tasks.filter((t) => inRange(t.date, from, to));
}

/* --------------------------------- streaks -------------------------------- */

/** Streak of consecutive days (ending today or yesterday) with >= 1 completed task. */
export function computeStreak(tasks: Task[]): { current: number; best: number } {
  const days = new Set(tasks.filter((t) => t.done).map((t) => t.date));
  if (days.size === 0) return { current: 0, best: 0 };

  const sorted = [...days].sort();
  let best = 1;
  let run = 1;
  for (let i = 1; i < sorted.length; i++) {
    const diff = differenceInCalendarDays(parseKey(sorted[i]), parseKey(sorted[i - 1]));
    if (diff === 1) run += 1;
    else run = 1;
    if (run > best) best = run;
  }

  // current streak: walk back from today (or yesterday if today has nothing yet)
  let current = 0;
  let cursor = new Date();
  if (!days.has(dateKey(cursor))) cursor = addDays(cursor, -1);
  while (days.has(dateKey(cursor))) {
    current += 1;
    cursor = addDays(cursor, -1);
  }
  return { current, best: Math.max(best, current) };
}

/** Longest streak inside an arbitrary list of day keys. */
export function longestRun(days: string[]): number {
  const sorted = [...new Set(days)].sort();
  let best = 0;
  let run = 0;
  let prev: Date | null = null;
  for (const key of sorted) {
    const d = parseKey(key);
    if (prev && differenceInCalendarDays(d, prev) === 1) run += 1;
    else run = 1;
    prev = d;
    if (run > best) best = run;
  }
  return best;
}

/* ------------------------------- day series ------------------------------- */

export interface DayPoint {
  date: string;
  label: string;
  short: string;
  planned: number;
  completed: number;
  rate: number;
  focusMinutes: number;
  learningMinutes: number;
  readingMinutes: number;
  totalMinutes: number;
}

export function daySeries(
  tasks: Task[],
  sessions: Session[],
  days: string[],
): DayPoint[] {
  const taskMap = new Map<string, { planned: number; completed: number }>();
  for (const t of tasks) {
    const row = taskMap.get(t.date) ?? { planned: 0, completed: 0 };
    row.planned += 1;
    if (t.done) row.completed += 1;
    taskMap.set(t.date, row);
  }
  const sessionMap = new Map<string, { focus: number; learning: number; reading: number }>();
  for (const s of sessions) {
    const row = sessionMap.get(s.date) ?? { focus: 0, learning: 0, reading: 0 };
    if (s.kind === "learning") row.learning += s.minutes;
    else if (s.kind === "reading") row.reading += s.minutes;
    else row.focus += s.minutes;
    sessionMap.set(s.date, row);
  }
  return days.map((day) => {
    const t = taskMap.get(day) ?? { planned: 0, completed: 0 };
    const s = sessionMap.get(day) ?? { focus: 0, learning: 0, reading: 0 };
    return {
      date: day,
      label: format(parseKey(day), "MMM d"),
      short: format(parseKey(day), "EEE"),
      planned: t.planned,
      completed: t.completed,
      rate: t.planned ? Math.round((t.completed / t.planned) * 100) : 0,
      focusMinutes: s.focus,
      learningMinutes: s.learning,
      readingMinutes: s.reading,
      totalMinutes: s.focus + s.learning + s.reading,
    };
  });
}

/** Aggregate a day series into ISO-week buckets (for month/year charts). */
export function weekBuckets(points: DayPoint[]): DayPoint[] {
  const map = new Map<string, DayPoint>();
  for (const p of points) {
    const key = weekKey(parseKey(p.date));
    const row =
      map.get(key) ??
      ({
        date: key,
        label: format(startOfWeek(parseKey(p.date), WEEK_OPTS), "MMM d"),
        short: `W${Number(key.split("-W")[1])}`,
        planned: 0,
        completed: 0,
        rate: 0,
        focusMinutes: 0,
        learningMinutes: 0,
        readingMinutes: 0,
        totalMinutes: 0,
      } satisfies DayPoint);
    row.planned += p.planned;
    row.completed += p.completed;
    row.focusMinutes += p.focusMinutes;
    row.learningMinutes += p.learningMinutes;
    row.readingMinutes += p.readingMinutes;
    row.totalMinutes += p.totalMinutes;
    map.set(key, row);
  }
  return [...map.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([, row]) => ({ ...row, rate: row.planned ? Math.round((row.completed / row.planned) * 100) : 0 }));
}

export function monthBuckets(points: DayPoint[]): DayPoint[] {
  const map = new Map<string, DayPoint>();
  for (const p of points) {
    const key = p.date.slice(0, 7);
    const row =
      map.get(key) ??
      ({
        date: key,
        label: format(parseKey(`${key}-01`), "MMM"),
        short: format(parseKey(`${key}-01`), "MMM"),
        planned: 0,
        completed: 0,
        rate: 0,
        focusMinutes: 0,
        learningMinutes: 0,
        readingMinutes: 0,
        totalMinutes: 0,
      } satisfies DayPoint);
    row.planned += p.planned;
    row.completed += p.completed;
    row.focusMinutes += p.focusMinutes;
    row.learningMinutes += p.learningMinutes;
    row.readingMinutes += p.readingMinutes;
    row.totalMinutes += p.totalMinutes;
    map.set(key, row);
  }
  return [...map.values()].map((row) => ({
    ...row,
    rate: row.planned ? Math.round((row.completed / row.planned) * 100) : 0,
  }));
}

/* ------------------------------- breakdowns ------------------------------- */

export interface CategorySlice {
  id: string;
  name: string;
  color: string;
  minutes: number;
  tasks: number;
  goalCount: number;
}

/** Real minutes per category from focus sessions, tasks fall back to estimates. */
export function categoryBreakdown(
  sessions: Session[],
  tasks: Task[],
  categories: Category[],
  from?: Date,
  to?: Date,
): CategorySlice[] {
  const slices = new Map<string, CategorySlice>();
  const ensure = (id: string | null): CategorySlice => {
    const key = id ?? "uncategorized";
    const existing = slices.get(key);
    if (existing) return existing;
    const cat = categories.find((c) => c.id === id);
    const slice: CategorySlice = {
      id: key,
      name: cat?.name ?? "Uncategorized",
      color: cat?.color ?? "#94A3B8",
      minutes: 0,
      tasks: 0,
      goalCount: 0,
    };
    slices.set(key, slice);
    return slice;
  };

  for (const s of sessions) {
    if (from && to && !inRange(s.date, from, to)) continue;
    if (!s.minutes) continue;
    ensure(s.categoryId).minutes += s.minutes;
  }
  for (const t of tasks) {
    if (from && to && !inRange(t.date, from, to)) continue;
    if (!t.done) continue;
    const slice = ensure(t.categoryId);
    slice.tasks += 1;
    // attribute effort when there are no explicit sessions for that category
    if (slice.minutes === 0) slice.minutes += Math.round(t.estimateMinutes * 0.5);
  }
  return [...slices.values()]
    .filter((s) => s.minutes > 0 || s.tasks > 0)
    .sort((a, b) => b.minutes - a.minutes);
}

/* ----------------------------- plan vs actual ----------------------------- */

export interface PlanVsActualPoint {
  label: string;
  key: string;
  plannedTasks: number;
  completedTasks: number;
  plannedMinutes: number;
  actualMinutes: number;
}

export function planVsActual(
  tasks: Task[],
  sessions: Session[],
  weeks = 8,
  end: Date = new Date(),
): PlanVsActualPoint[] {
  const lastWeekStart = startOfWeek(end, WEEK_OPTS);
  const points: PlanVsActualPoint[] = [];
  for (let i = weeks - 1; i >= 0; i--) {
    const start = addDays(lastWeekStart, -7 * i);
    const finish = addDays(start, 6);
    const weekTasks = tasks.filter((t) => inRange(t.date, start, finish));
    points.push({
      label: format(start, "MMM d"),
      key: weekKey(start),
      plannedTasks: weekTasks.length,
      completedTasks: weekTasks.filter((t) => t.done).length,
      plannedMinutes: weekTasks.reduce((sum, t) => sum + (t.estimateMinutes || 0), 0),
      actualMinutes: minutesInRange(sessions, start, finish),
    });
  }
  return points;
}

/* -------------------------------- heatmap -------------------------------- */

export interface HeatCell {
  date: string;
  count: number;
  minutes: number;
  level: 0 | 1 | 2 | 3 | 4;
}

export function heatmap(
  tasks: Task[],
  sessions: Session[],
  days = 371,
  end: Date = new Date(),
): HeatCell[] {
  const doneByDay = new Map<string, number>();
  const minutesByDay = new Map<string, number>();
  for (const t of tasks) {
    if (t.done) doneByDay.set(t.date, (doneByDay.get(t.date) ?? 0) + 1);
  }
  for (const s of sessions) {
    minutesByDay.set(s.date, (minutesByDay.get(s.date) ?? 0) + s.minutes);
  }
  const keys = lastNDays(days, end);
  const cells: HeatCell[] = keys.map((key) => {
    const count = doneByDay.get(key) ?? 0;
    const minutes = minutesByDay.get(key) ?? 0;
    const score = count + minutes / 30;
    const level: HeatCell["level"] =
      score === 0 ? 0 : score < 1 ? 1 : score < 2.5 ? 2 : score < 5 ? 3 : 4;
    return { date: key, count, minutes, level };
  });
  return cells;
}

/* ------------------------------ goal progress ----------------------------- */

export interface GoalProgressRow {
  goal: Goal;
  progress: number;
  category: Category | undefined;
}

export function goalsWithProgress(goals: Goal[], tasks: Task[]): GoalProgressRow[] {
  return goals.map((goal) => ({
    goal,
    progress: computeGoalProgress(goal, tasks).progress,
    category: undefined,
  }));
}

/* --------------------------------- reports -------------------------------- */

export interface ReportMetrics {
  completedTasks: number;
  plannedTasks: number;
  completionRate: number;
  focusMinutes: number;
  learningMinutes: number;
  readingMinutes: number;
  totalMinutes: number;
  sessions: number;
  activeDays: number;
  longestStreak: number;
  goalsCompleted: number;
  goalsProgressed: number;
  booksFinished: number;
  topicsCompleted: number;
  achievementsEarned: number;
  journalEntries: number;
  avgMinutesPerActiveDay: number;
  topCategory: CategorySlice | null;
}

export interface PeriodReport {
  range: RangeKey;
  from: string;
  to: string;
  label: string;
  current: ReportMetrics;
  previous: ReportMetrics;
}

function metricsFor(data: AnalyticsData, from: Date, to: Date): ReportMetrics {
  const tasks = tasksInRange(data.tasks, from, to);
  const sessions = data.sessions.filter((s) => inRange(s.date, from, to));
  const completed = tasks.filter((t) => t.done);
  const activeDays = new Set([
    ...completed.map((t) => t.date),
    ...sessions.filter((s) => s.minutes > 0).map((s) => s.date),
  ]);
  const focusMinutes = sessions
    .filter((s) => s.kind !== "learning" && s.kind !== "reading")
    .reduce((sum, s) => sum + s.minutes, 0);
  const learningMinutes = sessions
    .filter((s) => s.kind === "learning")
    .reduce((sum, s) => sum + s.minutes, 0);
  const readingMinutes = sessions
    .filter((s) => s.kind === "reading")
    .reduce((sum, s) => sum + s.minutes, 0);
  const totalMinutes = focusMinutes + learningMinutes + readingMinutes;
  const breakdown = categoryBreakdown(sessions, completed, data.categories);
  const goalsCompleted = data.goals.filter(
    (g) => g.status === "completed" && g.completedAt && inRange(g.completedAt.slice(0, 10), from, to),
  ).length;
  const goalsProgressed = data.goals.filter(
    (g) =>
      data.tasks.some((t) => t.goalId === g.id && t.done && inRange(t.date, from, to)) ||
      (g.updatedAt && inRange(g.updatedAt.slice(0, 10), from, to)),
  ).length;

  return {
    completedTasks: completed.length,
    plannedTasks: tasks.length,
    completionRate: tasks.length ? Math.round((completed.length / tasks.length) * 100) : 0,
    focusMinutes,
    learningMinutes,
    readingMinutes,
    totalMinutes,
    sessions: sessions.length,
    activeDays: activeDays.size,
    longestStreak: longestRun([...activeDays]),
    goalsCompleted,
    goalsProgressed,
    booksFinished: data.books.filter(
      (b) => b.finishedAt && inRange(b.finishedAt, from, to),
    ).length,
    topicsCompleted: data.topics.filter(
      (t) => t.completedAt && inRange(t.completedAt.slice(0, 10), from, to),
    ).length,
    achievementsEarned: data.achievements.filter(
      (a) => a.earnedAt && inRange(a.earnedAt.slice(0, 10), from, to),
    ).length,
    journalEntries: data.journal.filter((j) => inRange(j.date, from, to)).length,
    avgMinutesPerActiveDay: activeDays.size ? Math.round(totalMinutes / activeDays.size) : 0,
    topCategory: breakdown[0] ?? null,
  };
}

export function buildReport(
  data: AnalyticsData,
  range: RangeKey,
  anchor: Date = new Date(),
): PeriodReport {
  let from: Date;
  let to: Date;
  let prevFrom: Date;
  let prevTo: Date;
  let label: string;

  if (range === "weekly") {
    const key = weekKey(anchor);
    const cur = weekRange(key);
    from = cur.start;
    to = cur.end;
    prevFrom = addDays(from, -7);
    prevTo = addDays(to, -7);
    label = `Week ${Number(key.split("-W")[1])}, ${key.split("-")[0]}`;
  } else if (range === "monthly") {
    const key = monthKey(anchor);
    const cur = monthRange(key);
    from = cur.start;
    to = cur.end;
    const prevKey = monthKey(addDays(from, -1));
    const prev = monthRange(prevKey);
    prevFrom = prev.start;
    prevTo = prev.end;
    label = format(from, "MMMM yyyy");
  } else {
    const key = yearKey(anchor);
    const cur = yearRange(key);
    from = cur.start;
    to = cur.end;
    prevFrom = yearRange(String(Number(key) - 1)).start;
    prevTo = yearRange(String(Number(key) - 1)).end;
    label = key;
  }

  return {
    range,
    from: dateKey(from),
    to: dateKey(to),
    label,
    current: metricsFor(data, from, to),
    previous: metricsFor(data, prevFrom, prevTo),
  };
}

/* --------------------------- growth / cadence ---------------------------- */

export interface GrowthPoint {
  label: string;
  tasks: number;
  minutes: number;
  score: number;
}

/**
 * Composite personal-growth score per week: completed tasks + hours of deep work.
 * Strictly derived from stored activity, never synthetic.
 */
export function growthSeries(data: AnalyticsData, weeks = 12, end: Date = new Date()): GrowthPoint[] {
  const points = planVsActual(data.tasks, data.sessions, weeks, end);
  return points.map((p) => ({
    label: p.label,
    tasks: p.completedTasks,
    minutes: p.actualMinutes,
    score: Math.round(p.completedTasks * 4 + p.actualMinutes / 6),
  }));
}

export function cumulativeGrowth(data: AnalyticsData, months = 12): GrowthPoint[] {
  const end = new Date();
  const start = addDays(end, -365);
  const interval = { start, end };
  const days = lastNDays(366, end);
  const series = daySeries(data.tasks, data.sessions, days);
  const byMonth = eachMonthOfInterval(interval);
  let runningTasks = 0;
  let runningMinutes = 0;
  const index = new Map<string, DayPoint[]>();
  for (const point of series) {
    const key = point.date.slice(0, 7);
    const list = index.get(key) ?? [];
    list.push(point);
    index.set(key, list);
  }
  return byMonth.slice(-months).map((month) => {
    const key = format(month, "yyyy-MM");
    const rows = index.get(key) ?? [];
    runningTasks += rows.reduce((s, r) => s + r.completed, 0);
    runningMinutes += rows.reduce((s, r) => s + r.totalMinutes, 0);
    return {
      label: format(month, "MMM"),
      tasks: runningTasks,
      minutes: runningMinutes,
      score: Math.round(runningTasks * 4 + runningMinutes / 6),
    };
  });
}

/* ------------------------------ distribution ----------------------------- */

export function sessionKindTotals(sessions: Session[], from: Date, to: Date) {
  const buckets = {
    reading: 0,
    learning: 0,
    focus: 0,
    custom: 0,
    stopwatch: 0,
  };
  for (const s of sessions) {
    if (!inRange(s.date, from, to)) continue;
    buckets[s.kind] += s.minutes;
  }
  return buckets;
}

export function weeklyGoalPulse(goals: Goal[], tasks: Task[]) {
  const active = goals.filter((g) => g.status === "active");
  const avg = active.length
    ? Math.round(
        active.reduce((sum, g) => sum + computeGoalProgress(g, tasks).progress, 0) / active.length,
      )
    : 0;
  return {
    active: active.length,
    completed: goals.filter((g) => g.status === "completed").length,
    average: avg,
  };
}

/** Period overview used by dashboard cards. */
export function periodProgress(
  data: AnalyticsData,
  horizon: "weekly" | "monthly" | "yearly",
  anchor: Date = new Date(),
) {
  const range =
    horizon === "yearly" ? yearRange(yearKey(anchor)) :
    horizon === "monthly" ? monthRange(monthKey(anchor)) :
    weekRange(weekKey(anchor));
  const tasks = tasksInRange(data.tasks, range.start, range.end);
  const completed = tasks.filter((t) => t.done).length;
  const minutes = minutesInRange(data.sessions, range.start, range.end);
  return {
    planned: tasks.length,
    completed,
    rate: tasks.length ? Math.round((completed / tasks.length) * 100) : 0,
    minutes,
    from: range.start,
    to: range.end,
  };
}

/** Monthly buckets for the yearly-plan overview. */
export function monthsOfYear(year: string) {
  const { start } = yearRange(year);
  return Array.from({ length: 12 }, (_, i) => {
    const month = new Date(start.getFullYear(), i, 1);
    return {
      key: monthKey(month),
      label: format(month, "MMM"),
      full: format(month, "MMMM"),
      start: month,
    };
  });
}

export function yearWeekCount(year: string): number {
  const weeks = eachWeekOfInterval(
    { start: yearRange(year).start, end: yearRange(year).end },
    WEEK_OPTS,
  );
  return weeks.length;
}

export function periodKeysBetween(horizon: RangeKey, from: Date, to: Date): string[] {
  if (horizon === "yearly") {
    return eachMonthOfInterval({ start: from, end: to }).map((m) => yearKey(m));
  }
  if (horizon === "monthly") {
    return eachMonthOfInterval({ start: from, end: to }).map((m) => monthKey(m));
  }
  return eachWeekOfInterval({ start: from, end: to }, WEEK_OPTS).map((d) => weekKey(d));
}

export { periodRange };
