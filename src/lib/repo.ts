import { db, DEFAULT_SETTINGS } from "./db";
import { todayKey, weekKey, monthKey, yearKey, parseKey, dateKey, periodRange } from "./dates";
import type {
  Achievement,
  Book,
  BookNote,
  Category,
  Goal,
  GoalHorizon,
  JournalEntry,
  LearningTopic,
  Session,
  Settings,
  Task,
} from "./types";
import { uid } from "./utils";

const nowIso = () => new Date().toISOString();

export function defaultPeriodKey(horizon: GoalHorizon, date: Date = new Date()): string {
  if (horizon === "yearly") return yearKey(date);
  if (horizon === "monthly") return monthKey(date);
  return weekKey(date);
}

/* ---------------------------------- meta ---------------------------------- */

export async function getSettings(): Promise<Settings> {
  const row = await db.settings.get("app");
  if (row) return { ...DEFAULT_SETTINGS, ...row };
  await db.settings.put(DEFAULT_SETTINGS);
  return DEFAULT_SETTINGS;
}

export async function saveSettings(patch: Partial<Settings>): Promise<void> {
  const current = await getSettings();
  await db.settings.put({ ...current, ...patch, id: "app" });
}

/* -------------------------------- categories ------------------------------- */

export async function createCategory(input: {
  name: string;
  color: string;
  icon: string;
}): Promise<string> {
  const category: Category = {
    id: uid("cat"),
    name: input.name.trim(),
    color: input.color,
    icon: input.icon,
    createdAt: nowIso(),
  };
  await db.categories.add(category);
  return category.id;
}

export async function updateCategory(id: string, patch: Partial<Category>): Promise<void> {
  await db.categories.update(id, patch);
}

export async function deleteCategory(id: string): Promise<void> {
  await db.transaction("rw", db.categories, db.tasks, db.goals, db.books, db.topics, async () => {
    await db.categories.delete(id);
    await db.tasks.where("categoryId").equals(id).modify({ categoryId: null });
    await db.goals.where("categoryId").equals(id).modify({ categoryId: null });
    await db.books.where("categoryId").equals(id).modify({ categoryId: null });
    await db.topics.where("categoryId").equals(id).modify({ categoryId: null });
  });
}

/* ---------------------------------- goals --------------------------------- */

export interface GoalInput {
  title: string;
  description?: string;
  categoryId?: string | null;
  horizon: GoalHorizon;
  periodKey?: string;
  startDate?: string;
  deadline?: string;
  metricLabel?: string;
  targetValue?: number;
  currentValue?: number;
  progress?: number;
  manualProgress?: number;
  milestones?: { title: string; done?: boolean; weight?: number }[];
  smart?: Goal["smart"];
  priority?: Goal["priority"];
}

export async function createGoal(input: GoalInput): Promise<string> {
  const id = uid("goal");
  const periodKey = input.periodKey || defaultPeriodKey(input.horizon);
  const range = periodRange(input.horizon, periodKey);
  const goal: Goal = {
    id,
    title: input.title.trim(),
    description: input.description?.trim() ?? "",
    categoryId: input.categoryId ?? null,
    horizon: input.horizon,
    periodKey,
    startDate: input.startDate || dateKey(range.start),
    deadline: input.deadline || dateKey(range.end),
    metricLabel: input.metricLabel ?? "",
    targetValue: input.targetValue ?? 0,
    currentValue: input.currentValue ?? 0,
    progress: input.progress ?? 0,
    manualProgress: input.manualProgress ?? input.progress ?? 0,
    milestones: (input.milestones ?? []).map((m) => ({
      id: uid("ms"),
      title: m.title,
      done: m.done ?? false,
      weight: m.weight ?? 1,
    })),
    smart: input.smart ?? null,
    priority: input.priority ?? "medium",
    status: "active",
    createdAt: nowIso(),
    updatedAt: nowIso(),
    completedAt: null,
  };
  await db.goals.add(goal);
  return id;
}

export async function updateGoal(id: string, patch: Partial<Goal>): Promise<void> {
  await db.goals.update(id, { ...patch, updatedAt: nowIso() });
}

export async function deleteGoal(id: string): Promise<void> {
  await db.transaction("rw", db.goals, db.tasks, async () => {
    await db.goals.delete(id);
    await db.tasks.where("goalId").equals(id).modify({ goalId: null });
  });
}

export async function setGoalStatus(id: string, status: Goal["status"]): Promise<void> {
  const goal = await db.goals.get(id);
  if (!goal) return;
  const patch: Partial<Goal> = { status, updatedAt: nowIso() };
  if (status === "completed") {
    patch.progress = 100;
    patch.manualProgress = 100;
    patch.completedAt = nowIso();
    if (goal.targetValue > 0) patch.currentValue = goal.targetValue;
    patch.milestones = goal.milestones.map((m) => ({ ...m, done: true }));
  } else if (goal.status === "completed") {
    // reopening drops the manual 100% claim so computed progress takes over again
    patch.completedAt = null;
    patch.manualProgress = 0;
  }
  await db.goals.update(id, patch);
}

/* ----------------------------- goal progress ------------------------------ */

export interface GoalMetrics {
  progress: number;
  milestoneProgress: number;
  metricProgress: number;
  linkedTotal: number;
  linkedDone: number;
  taskProgress: number;
}

/**
 * Progress rule — the stored `progress` is always derived:
 *  - stages (weighted milestones), the measurable metric and linked tasks each
 *    contribute one signal; the average of available signals is the progress,
 *  - an explicitly asserted `manualProgress` acts as a floor, never a drag,
 *  - a completed goal is always shown at 100%.
 */
export function computeGoalProgress(
  goal: Goal,
  tasks: Task[],
): GoalMetrics {
  const linked = tasks.filter((t) => t.goalId === goal.id);
  const linkedDone = linked.filter((t) => t.done).length;
  const taskProgress = linked.length ? (linkedDone / linked.length) * 100 : 0;

  const totalWeight = goal.milestones.reduce((sum, m) => sum + (m.weight || 1), 0);
  const doneWeight = goal.milestones.reduce(
    (sum, m) => sum + (m.done ? m.weight || 1 : 0),
    0,
  );
  const milestoneProgress = totalWeight ? (doneWeight / totalWeight) * 100 : 0;

  const metricProgress = goal.targetValue > 0
    ? Math.min(100, (goal.currentValue / goal.targetValue) * 100)
    : 0;

  const signals: number[] = [];
  if (goal.milestones.length) signals.push(milestoneProgress);
  if (goal.targetValue > 0) signals.push(metricProgress);
  if (linked.length) signals.push(taskProgress);

  const computed = signals.length
    ? signals.reduce((a, b) => a + b, 0) / signals.length
    : 0;
  const manual = goal.manualProgress ?? 0;

  let progress = Math.max(computed, manual);
  if (goal.status === "completed") progress = 100;
  progress = Math.max(0, Math.min(100, progress));

  return {
    progress: Math.round(progress),
    milestoneProgress: Math.round(milestoneProgress),
    metricProgress: Math.round(metricProgress),
    linkedTotal: linked.length,
    linkedDone,
    taskProgress: Math.round(taskProgress),
  };
}

export async function recomputeGoal(id: string, opts?: { autoComplete?: boolean }): Promise<void> {
  const goal = await db.goals.get(id);
  if (!goal || goal.status === "completed") return;
  const tasks = await db.tasks.where("goalId").equals(id).toArray();
  const { progress } = computeGoalProgress(goal, tasks);
  const patch: Partial<Goal> = { progress, updatedAt: nowIso() };
  if (progress >= 100 && opts?.autoComplete !== false) {
    patch.status = "completed";
    patch.completedAt = nowIso();
  }
  await db.goals.update(id, patch);
}

/* ---------------------------------- tasks --------------------------------- */

export interface TaskInput {
  title: string;
  notes?: string;
  date?: string;
  goalId?: string | null;
  categoryId?: string | null;
  priority?: Task["priority"];
  estimateMinutes?: number;
  done?: boolean;
}

export async function createTask(input: TaskInput): Promise<string> {
  const date = input.date ?? todayKey();
  const task: Task = {
    id: uid("task"),
    title: input.title.trim(),
    notes: input.notes?.trim() ?? "",
    date,
    goalId: input.goalId ?? null,
    categoryId: input.categoryId ?? null,
    priority: input.priority ?? "medium",
    estimateMinutes: input.estimateMinutes ?? 30,
    done: input.done ?? false,
    completedAt: input.done ? nowIso() : null,
    createdAt: nowIso(),
    updatedAt: nowIso(),
    weekKey: weekKey(parseKey(date)),
  };
  await db.tasks.add(task);
  if (task.goalId) await recomputeGoal(task.goalId);
  return task.id;
}

export async function updateTask(id: string, patch: Partial<Task>): Promise<void> {
  const before = await db.tasks.get(id);
  if (!before) return;
  const next: Partial<Task> = { ...patch, updatedAt: nowIso() };
  if (patch.date && patch.date !== before.date) {
    next.weekKey = weekKey(parseKey(patch.date));
  }
  await db.tasks.update(id, next);
  const after = await db.tasks.get(id);
  const goalId = patch.goalId ?? before.goalId;
  if (goalId) await recomputeGoal(goalId);
  if (before.goalId && before.goalId !== goalId) await recomputeGoal(before.goalId);
  if (after?.done && !before.done) await evaluateAchievements();
}

export async function toggleTask(id: string, done: boolean): Promise<void> {
  await updateTask(id, { done, completedAt: done ? nowIso() : null });
}

export async function deleteTask(id: string): Promise<void> {
  const task = await db.tasks.get(id);
  await db.tasks.delete(id);
  if (task?.goalId) await recomputeGoal(task.goalId);
}

export async function moveTask(id: string, date: string): Promise<void> {
  await updateTask(id, { date, weekKey: weekKey(parseKey(date)) });
}

/* -------------------------------- sessions -------------------------------- */

export interface SessionInput {
  kind: Session["kind"];
  title: string;
  minutes: number;
  categoryId?: string | null;
  bookId?: string | null;
  topicId?: string | null;
  preset?: string | null;
  result?: string;
  notes?: string;
  date?: string;
  startedAt?: string;
  endedAt?: string;
}

export async function createSession(input: SessionInput): Promise<string> {
  const session: Session = {
    id: uid("ses"),
    kind: input.kind,
    title: input.title.trim(),
    minutes: Math.max(0, Math.round(input.minutes)),
    categoryId: input.categoryId ?? null,
    bookId: input.bookId ?? null,
    topicId: input.topicId ?? null,
    preset: input.preset ?? null,
    result: input.result?.trim() ?? "",
    notes: input.notes?.trim() ?? "",
    date: input.date ?? todayKey(),
    startedAt: input.startedAt ?? nowIso(),
    endedAt: input.endedAt ?? nowIso(),
  };
  await db.sessions.add(session);
  await evaluateAchievements();
  return session.id;
}

export async function deleteSession(id: string): Promise<void> {
  await db.sessions.delete(id);
}

/* ---------------------------------- books --------------------------------- */

export interface BookInput {
  title: string;
  author?: string;
  totalPages: number;
  currentPage?: number;
  categoryId?: string | null;
  notes?: string;
  status?: Book["status"];
  coverColor?: string;
}

export async function createBook(input: BookInput): Promise<string> {
  const currentPage = Math.min(input.currentPage ?? 0, input.totalPages);
  const book: Book = {
    id: uid("book"),
    title: input.title.trim(),
    author: input.author?.trim() ?? "",
    totalPages: Math.max(1, input.totalPages),
    currentPage,
    categoryId: input.categoryId ?? null,
    status: input.status ?? (currentPage > 0 ? "reading" : "planned"),
    notes: input.notes ?? "",
    startedAt: currentPage > 0 ? todayKey() : null,
    finishedAt: null,
    createdAt: nowIso(),
    updatedAt: nowIso(),
    coverColor: input.coverColor ?? "#0EA5A5",
  };
  await db.books.add(book);
  return book.id;
}

export async function updateBook(id: string, patch: Partial<Book>): Promise<void> {
  const book = await db.books.get(id);
  if (!book) return;
  const next: Partial<Book> = { ...patch, updatedAt: nowIso() };
  const currentPage = patch.currentPage ?? book.currentPage;
  const totalPages = patch.totalPages ?? book.totalPages;
  if (currentPage >= totalPages && totalPages > 0) {
    next.status = "finished";
    next.finishedAt = book.finishedAt ?? todayKey();
  } else if (patch.status === "reading" && !book.startedAt) {
    next.startedAt = todayKey();
  }
  await db.books.update(id, next);
  if (next.status === "finished") await evaluateAchievements();
}

export async function deleteBook(id: string): Promise<void> {
  await db.transaction("rw", db.books, db.bookNotes, async () => {
    await db.books.delete(id);
    await db.bookNotes.where("bookId").equals(id).delete();
  });
}

export async function addBookNote(input: { bookId: string; page: number; text: string }) {
  const note: BookNote = {
    id: uid("bnote"),
    bookId: input.bookId,
    page: input.page,
    text: input.text.trim(),
    createdAt: nowIso(),
  };
  await db.bookNotes.add(note);
  return note.id;
}

export async function deleteBookNote(id: string) {
  await db.bookNotes.delete(id);
}

/* --------------------------------- topics --------------------------------- */

export interface TopicInput {
  title: string;
  description?: string;
  categoryId?: string | null;
  goalText?: string;
  progress?: number;
  notes?: string;
  resources?: LearningTopic["resources"];
}

export async function createTopic(input: TopicInput): Promise<string> {
  const topic: LearningTopic = {
    id: uid("topic"),
    title: input.title.trim(),
    description: input.description?.trim() ?? "",
    categoryId: input.categoryId ?? null,
    goalText: input.goalText?.trim() ?? "",
    progress: input.progress ?? 0,
    status: "active",
    notes: input.notes ?? "",
    resources: input.resources ?? [],
    createdAt: nowIso(),
    updatedAt: nowIso(),
    completedAt: null,
  };
  await db.topics.add(topic);
  return topic.id;
}

export async function updateTopic(id: string, patch: Partial<LearningTopic>): Promise<void> {
  const next: Partial<LearningTopic> = { ...patch, updatedAt: nowIso() };
  if (patch.progress !== undefined && patch.progress >= 100) {
    next.status = "completed";
    next.completedAt = nowIso();
  }
  await db.topics.update(id, next);
  if (next.status === "completed") await evaluateAchievements();
}

export async function deleteTopic(id: string): Promise<void> {
  await db.transaction("rw", db.topics, db.sessions, async () => {
    await db.topics.delete(id);
    await db.sessions.where("topicId").equals(id).modify({ topicId: null });
  });
}

/* ------------------------------ achievements ------------------------------ */

export async function createAchievement(input: {
  title: string;
  description?: string;
  rule?: Achievement["rule"];
}): Promise<string> {
  const achievement: Achievement = {
    id: uid("ach"),
    title: input.title.trim(),
    description: input.description?.trim() ?? "",
    rule: input.rule ?? null,
    earnedAt: null,
    createdAt: nowIso(),
  };
  await db.achievements.add(achievement);
  return achievement.id;
}

export async function updateAchievement(id: string, patch: Partial<Achievement>) {
  await db.achievements.update(id, patch);
}

export async function deleteAchievement(id: string) {
  await db.achievements.delete(id);
}

export async function markAchievementEarned(id: string, earned = true) {
  await db.achievements.update(id, { earnedAt: earned ? nowIso() : null });
}

export interface AchievementStats {
  tasksDone: number;
  focusMinutes: number;
  booksFinished: number;
  learningMinutes: number;
  goalsCompleted: number;
  bestStreak: number;
}

export function ruleValue(rule: Achievement["rule"], stats: AchievementStats): number {
  if (!rule) return 0;
  switch (rule.type) {
    case "tasks":
      return stats.tasksDone;
    case "sessions_minutes":
      return stats.focusMinutes;
    case "books":
      return stats.booksFinished;
    case "learning_hours":
      return Math.round(stats.learningMinutes / 60);
    case "goals":
      return stats.goalsCompleted;
    case "streak":
      return stats.bestStreak;
    default:
      return 0;
  }
}

export const RULE_LABELS: Record<Achievement["rule"] extends null ? never : NonNullable<Achievement["rule"]>["type"], string> = {
  tasks: "Completed tasks",
  sessions_minutes: "Focus minutes",
  books: "Books finished",
  learning_hours: "Learning hours",
  goals: "Goals completed",
  streak: "Best streak (days)",
};

/** Awards any achievement whose rule threshold has been met by real activity. */
export async function evaluateAchievements(stats?: AchievementStats): Promise<Achievement[]> {
  const achievements = await db.achievements.toArray();
  const pending = achievements.filter((a) => a.rule && !a.earnedAt);
  if (!pending.length) return [];
  const s = stats ?? (await computeAchievementStats());
  const earned: Achievement[] = [];
  for (const a of pending) {
    if (ruleValue(a.rule, s) >= (a.rule?.threshold ?? Infinity)) {
      const earnedAt = nowIso();
      await db.achievements.update(a.id, { earnedAt });
      earned.push({ ...a, earnedAt });
    }
  }
  return earned;
}

export async function computeAchievementStats(): Promise<AchievementStats> {
  const [tasks, sessions, books, goals] = await Promise.all([
    db.tasks.toArray(),
    db.sessions.toArray(),
    db.books.toArray(),
    db.goals.toArray(),
  ]);
  const { best: bestStreak } = await import("./analytics").then((m) =>
    m.computeStreak(tasks),
  );
  return {
    tasksDone: tasks.filter((t) => t.done).length,
    focusMinutes: sessions.reduce((sum, s) => sum + s.minutes, 0),
    booksFinished: books.filter((b) => b.status === "finished").length,
    learningMinutes: sessions
      .filter((s) => s.kind === "learning")
      .reduce((sum, s) => sum + s.minutes, 0),
    goalsCompleted: goals.filter((g) => g.status === "completed").length,
    bestStreak,
  };
}

/* --------------------------------- journal -------------------------------- */

export async function createJournalEntry(input: Partial<JournalEntry>): Promise<string> {
  const entry: JournalEntry = {
    id: uid("jrnl"),
    date: input.date ?? todayKey(),
    title: input.title?.trim() || "Untitled entry",
    content: input.content ?? "",
    mood: input.mood ?? 3,
    tags: input.tags ?? [],
    gratitude: input.gratitude ?? "",
    createdAt: nowIso(),
    updatedAt: nowIso(),
  };
  await db.journal.add(entry);
  return entry.id;
}

export async function updateJournalEntry(id: string, patch: Partial<JournalEntry>) {
  await db.journal.update(id, { ...patch, updatedAt: nowIso() });
}

export async function deleteJournalEntry(id: string) {
  await db.journal.delete(id);
}
