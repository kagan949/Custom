/**
 * Headless functional test of the ASCEND data layer.
 * Run with: npm run test:data
 *
 * Uses fake-indexeddb to exercise the same code paths the UI calls:
 * goal/task CRUD, progress propagation, analytics aggregation, reports and
 * backup round-trips.
 */
import "fake-indexeddb/auto";
import { format, subDays } from "date-fns";

const results: { name: string; ok: boolean; info?: string }[] = [];
function check(name: string, condition: boolean, info?: string) {
  results.push({ name, ok: condition, info });
  if (!condition) console.error(`FAIL  ${name}${info ? ` — ${info}` : ""}`);
}

async function main() {
  const { db } = await import("../src/lib/db");
  const repo = await import("../src/lib/repo");
  const analytics = await import("../src/lib/analytics");
  const dates = await import("../src/lib/dates");
  const backup = await import("../src/lib/backup");

  const today = dates.todayKey();

  /* ------------------------------ categories ----------------------------- */
  const catId = await repo.createCategory({ name: "Learning", color: "#0EA5A5", icon: "GraduationCap" });
  check("category created", (await db.categories.count()) === 1);

  /* --------------------------------- goals ------------------------------- */
  const goalId = await repo.createGoal({
    title: "Ship ASCEND v1",
    description: "Working planning system",
    categoryId: catId,
    horizon: "yearly",
    periodKey: dates.yearKey(),
    milestones: [
      { title: "Design", done: true, weight: 1 },
      { title: "Build", done: false, weight: 1 },
    ],
    targetValue: 10,
    currentValue: 5,
    metricLabel: "features",
  });

  /* --------------------------------- tasks ------------------------------- */
  const t1 = await repo.createTask({ title: "Wire up analytics", date: today, goalId, categoryId: catId, estimateMinutes: 60 });
  const t2 = await repo.createTask({ title: "Write README", date: today, goalId, estimateMinutes: 30 });
  await repo.createTask({ title: "Future task", date: dates.dateKey(subDays(new Date(), -2)) });

  let goal = (await db.goals.get(goalId))!;
  check("goal starts at partial progress", goal.progress > 0 && goal.progress < 100, `progress=${goal.progress}`);

  const beforeOne = goal.progress;
  await repo.toggleTask(t1, true);
  goal = (await db.goals.get(goalId))!;
  const afterOne = goal.progress;
  check("completing a linked task raises goal progress", afterOne > beforeOne, `${beforeOne} -> ${afterOne}`);

  await repo.toggleTask(t2, true);
  goal = (await db.goals.get(goalId))!;
  check("progress stays below 100 while stages/metrics are open", goal.progress < 100, `progress=${goal.progress}`);
  check("auto-complete does not fire early", goal.status === "active", `status=${goal.status}`);

  // finish the remaining signals: second stage + metric target
  await repo.updateGoal(goalId, {
    milestones: goal.milestones.map((m) => ({ ...m, done: true })),
    currentValue: 10,
  });
  await repo.recomputeGoal(goalId);
  goal = (await db.goals.get(goalId))!;
  check("goal auto-completes when every signal is complete", goal.status === "completed", `status=${goal.status} progress=${goal.progress}`);
  check("completed goal progress is 100", goal.progress === 100, `progress=${goal.progress}`);

  const reopenedId = await repo.createGoal({ title: "Manual floor goal", horizon: "weekly", progress: 40 });
  let manualGoal = (await db.goals.get(reopenedId))!;
  check("manual progress acts as a floor", repo.computeGoalProgress(manualGoal, []).progress === 40, `got=${repo.computeGoalProgress(manualGoal, []).progress}`);
  await repo.createTask({ title: "Floor task", date: today, goalId: reopenedId });
  manualGoal = (await db.goals.get(reopenedId))!;
  check("derived progress can overtake the floor", repo.computeGoalProgress(manualGoal, await db.tasks.toArray()).progress >= 40);
  await repo.deleteGoal(reopenedId);

  /* -------------------------------- moving ------------------------------- */
  const t3 = await repo.createTask({ title: "Move me", date: dates.dateKey(subDays(new Date(), 3)) });
  const before = (await db.tasks.get(t3))!;
  await repo.moveTask(t3, today);
  const after = (await db.tasks.get(t3))!;
  check("moving a task updates its date", after.date === today);
  check("moving a task updates its weekKey", after.weekKey === dates.weekKey(), `${before.weekKey} -> ${after.weekKey}`);

  /* -------------------------------- sessions ----------------------------- */
  await repo.createSession({ kind: "learning", title: "Analytics", minutes: 45, categoryId: catId, date: today });
  await repo.createSession({ kind: "reading", title: "Deep Work", minutes: 30, date: today, categoryId: catId });
  await repo.createSession({ kind: "focus", title: "Build", minutes: 25, date: dates.dateKey(subDays(new Date(), 1)) });
  check("sessions stored", (await db.sessions.count()) === 3);

  /* --------------------------------- books ------------------------------- */
  const bookId = await repo.createBook({ title: "Deep Work", author: "Cal Newport", totalPages: 300, currentPage: 100 });
  check("book progress tracked", (await db.books.get(bookId))!.currentPage === 100);
  await repo.updateBook(bookId, { currentPage: 300 });
  const finished = (await db.books.get(bookId))!;
  check("book auto-finishes at last page", finished.status === "finished");
  await repo.addBookNote({ bookId, page: 120, text: "Attention is the bottleneck." });
  check("book note stored", (await db.bookNotes.where("bookId").equals(bookId).count()) === 1);

  /* -------------------------------- topics ------------------------------- */
  const topicId = await repo.createTopic({ title: "Systems thinking", categoryId: catId, progress: 20, goalText: "Model 3 loops" });
  await repo.updateTopic(topicId, { progress: 100 });
  check("topic completes at 100%", (await db.topics.get(topicId))!.status === "completed");
  await repo.createSession({ kind: "learning", title: "Systems thinking", minutes: 20, topicId, date: today });

  /* ----------------------------- achievements ---------------------------- */
  const achievementId = await repo.createAchievement({
    title: "2 tasks completed",
    rule: { type: "tasks", threshold: 2 },
  });
  const stats = await repo.computeAchievementStats();
  check("achievement stats use real data", stats.tasksDone === 2, `tasksDone=${stats.tasksDone}`);
  const earned = await repo.evaluateAchievements(stats);
  check("rule-based achievement unlocks", earned.some((a) => a.id === achievementId));
  check("earnedAt persisted", Boolean((await db.achievements.get(achievementId))!.earnedAt));

  /* -------------------------------- journal ------------------------------ */
  await repo.createJournalEntry({ title: "Day one", content: "Started strong", mood: 4, date: today });
  check("journal entry stored", (await db.journal.count()) === 1);

  /* ------------------------------- analytics ----------------------------- */
  const data = {
    tasks: await db.tasks.toArray(),
    sessions: await db.sessions.toArray(),
    goals: await db.goals.toArray(),
    books: await db.books.toArray(),
    topics: await db.topics.toArray(),
    achievements: await db.achievements.toArray(),
    journal: await db.journal.toArray(),
    categories: await db.categories.toArray(),
  };

  const week = dates.weekRange(dates.weekKey());
  const minutesToday = analytics.minutesInRange(data.sessions, dates.parseKey(today), dates.parseKey(today));
  check("minutes today = 45 + 30 + 20", minutesToday === 95, `got ${minutesToday}`);

  const weekProgress = analytics.periodProgress(data, "weekly");
  check("weekly progress counts planned tasks", weekProgress.planned >= 4, `planned=${weekProgress.planned}`);
  check("weekly progress counts completed", weekProgress.completed === 2, `completed=${weekProgress.completed}`);

  const series = analytics.daySeries(data.tasks, data.sessions, dates.lastNDays(7));
  check("day series has 7 points", series.length === 7);
  const todayPoint = series[series.length - 1];
  check("today point aggregates sessions", todayPoint.totalMinutes === 95, `got ${todayPoint.totalMinutes}`);
  check("today point aggregates completions", todayPoint.completed === 2, `got ${todayPoint.completed}`);

  const buckets = analytics.weekBuckets(series);
  check("week buckets collapse points", buckets.length >= 1 && buckets.length <= 2);

  const breakdown = analytics.categoryBreakdown(data.sessions, data.tasks, data.categories);
  const learningSlice = breakdown.find((slice) => slice.id === catId);
  check("category breakdown attributes real minutes", (learningSlice?.minutes ?? 0) >= 75, `got ${learningSlice?.minutes}`);

  const streak = analytics.computeStreak(data.tasks);
  check("streak counts consecutive active days", streak.current >= 1, `current=${streak.current}`);

  const heat = analytics.heatmap(data.tasks, data.sessions, 371);
  check("heatmap spans a year", heat.length === 371);
  check("heatmap reflects today", heat[heat.length - 1].level > 0);

  const report = analytics.buildReport(data, "weekly");
  check("weekly report has current metrics", report.current.completedTasks === 2, `got ${report.current.completedTasks}`);
  check("weekly report has previous metrics", typeof report.previous.completedTasks === "number");
  const monthReport = analytics.buildReport(data, "monthly");
  check("monthly report built", monthReport.range === "monthly" && monthReport.from <= monthReport.to);
  const yearReport = analytics.buildReport(data, "yearly");
  check("yearly report built", yearReport.current.totalMinutes >= 120);

  const pva = analytics.planVsActual(data.tasks, data.sessions, 8);
  check("plan vs actual returns 8 weeks", pva.length === 8);
  check("plan vs actual has real minutes", pva[pva.length - 1].actualMinutes === minutesInWeek(data.sessions, week), "");

  const growth = analytics.growthSeries(data, 12);
  check("growth series has 12 points", growth.length === 12);
  check("growth score reflects activity", growth[growth.length - 1].score > 0);

  const goalProgress = repo.computeGoalProgress(data.goals[0], data.tasks);
  check("computeGoalProgress returns 100 for completed goal", goalProgress.progress === 100, `got ${goalProgress.progress}`);

  /* --------------------------------- backup ------------------------------ */
  const payload = await backup.collectBackup();
  const summary = backup.summarize(payload);
  check("backup summary counts tasks", summary.tasks === 5, `got ${summary.tasks}`);
  const validated = backup.validateBackup(JSON.parse(JSON.stringify(payload)));
  check("backup validates its own export", validated.ok);

  const invalid = backup.validateBackup({ app: "OTHER" });
  check("backup rejects foreign files", !invalid.ok);

  await backup.resetAllData();
  check("reset clears tasks", (await db.tasks.count()) === 0);
  check("reset restores default settings", (await db.settings.get("app")) !== undefined);

  if (validated.ok) {
    await backup.restoreBackup(validated.payload, "replace");
    check("restore brings data back", (await db.tasks.count()) === 5);
    check("restore keeps relations", (await db.sessions.count()) === 4);
  }

  await backup.restoreBackup(validated.ok ? validated.payload : payload, "merge");
  check("merge does not duplicate rows", (await db.tasks.count()) === 5, `got ${await db.tasks.count()}`);

  /* ------------------------------ date helpers --------------------------- */
  check("week key format", /^\d{4}-W\d{2}$/.test(dates.weekKey()));
  check("shiftPeriod weekly", dates.shiftPeriod("weekly", dates.weekKey(), 1) !== dates.weekKey());
  check("month grid has 42 cells", dates.monthGrid(dates.monthKey()).length === 42);
  check("month range covers month", format(dates.monthRange("2026-02").end, "yyyy-MM-dd") === "2026-02-28");

  /* --------------------------------- report ----------------------------- */
  const failed = results.filter((result) => !result.ok);
  console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
  if (failed.length > 0) {
    console.error("\nFailed checks:");
    failed.forEach((result) => console.error(`  - ${result.name} ${result.info ?? ""}`));
    process.exit(1);
  }
  process.exit(0);
}

function minutesInWeek(sessions: { date: string; minutes: number }[], range: { start: Date; end: Date }) {
  return sessions
    .filter((session) => {
      const date = new Date(`${session.date}T00:00:00`);
      return date >= range.start && date <= range.end;
    })
    .reduce((sum, session) => sum + session.minutes, 0);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
