/**
 * Server-render smoke test for interactive components.
 * Catches crashes in charts, dialogs, forms and store wiring without a browser.
 * Run: npx tsx scripts/test-render.tsx
 */
import * as React from "react";
import { createElement as h } from "react";

// JSX-automatic runtime relies on a global React in plain node; provide it.
(globalThis as unknown as { React: unknown }).React = React;

const results: { name: string; ok: boolean; error?: string }[] = [];
function attempt(name: string, render: () => string) {
  try {
    const html = render();
    results.push({ name, ok: html.length > 0 });
  } catch (error) {
    results.push({ name, ok: false, error: error instanceof Error ? error.message : String(error) });
  }
}

async function main() {
  const { renderToString } = await import("react-dom/server");
  const { TasksTrendChart, MinutesTrendChart, PlanVsActualChart } = await import("../src/components/charts/tasks-chart");
  const { GrowthChart } = await import("../src/components/charts/growth-chart");
  const { CategoryDonut } = await import("../src/components/charts/category-chart");
  const { GoalProgressChart } = await import("../src/components/charts/goal-progress-chart");
  const { ActivityHeatmap } = await import("../src/components/charts/heatmap");
  const { ProgressRing } = await import("../src/components/shared/progress-ring");
  const { StatCard } = await import("../src/components/shared/stat-card");
  const { PageHeader } = await import("../src/components/shared/page-header");
  const { EmptyState } = await import("../src/components/ui/empty-state");
  const { TooltipProvider } = await import("../src/components/ui/tooltip");
  const withProvider = (element: React.ReactElement) => h(TooltipProvider, null, element);

  const points = Array.from({ length: 7 }, (_, index) => ({
    date: `2026-11-${(17 + index).toString().padStart(2, "0")}`,
    label: `Nov ${17 + index}`,
    short: "Mon",
    planned: index,
    completed: Math.max(0, index - 1),
    rate: 50,
    focusMinutes: index * 10,
    learningMinutes: index * 5,
    readingMinutes: index * 2,
    totalMinutes: index * 17,
  }));

  const growth = points.map((point) => ({ label: point.label, tasks: point.completed, minutes: point.totalMinutes, score: point.completed * 4 }));

  attempt("TasksTrendChart area", () => renderToString(h(TasksTrendChart, { data: points })));
  attempt("TasksTrendChart bar", () => renderToString(h(TasksTrendChart, { data: points, variant: "bar" })));
  attempt("MinutesTrendChart", () => renderToString(h(MinutesTrendChart, { data: points })));
  attempt("PlanVsActualChart", () => renderToString(h(PlanVsActualChart, { data: points.map((p) => ({ label: p.label, key: p.date, plannedTasks: 3, completedTasks: 2, plannedMinutes: 90, actualMinutes: p.totalMinutes })) })));
  attempt("GrowthChart", () => renderToString(h(GrowthChart, { data: growth })));
  attempt("CategoryDonut", () => renderToString(h(CategoryDonut, { data: [{ id: "c1", name: "Learning", color: "#0EA5A5", minutes: 120, tasks: 2, goalCount: 1 }] })));
  attempt("CategoryDonut empty", () => renderToString(h(CategoryDonut, { data: [] })));
  attempt("GoalProgressChart", () => renderToString(h(GoalProgressChart, { goals: [], progressOf: () => 40 })));
  attempt("ActivityHeatmap", () => renderToString(withProvider(h(ActivityHeatmap, { cells: points.map((p) => ({ date: p.date, count: p.completed, minutes: p.totalMinutes, level: 2 as const })) }))));
  attempt("ProgressRing", () => renderToString(h(ProgressRing, { value: 42, size: 60 }, h("span", null, "42%"))));
  attempt("StatCard", () => renderToString(h(StatCard, { label: "Focus", value: "2h", hint: "today", trend: { value: 12 } })));
  attempt("PageHeader", () => renderToString(h(PageHeader, { title: "Analytics", description: "Real data" })));
  attempt("EmptyState", () => renderToString(h(EmptyState, { icon: (() => h("span")) as never, title: "Nothing" })));

  // page-level views: they render skeletons/empty states on the server
  const views: [string, () => Promise<{ default: React.ComponentType }> | Promise<Record<string, unknown>>, string][] = [
    ["DashboardView", () => import("../src/components/dashboard/dashboard-view"), "DashboardView"],
    ["GoalsView", () => import("../src/components/goals/goals-view"), "GoalsView"],
    ["YearlyView", () => import("../src/components/plan/yearly-view"), "YearlyView"],
    ["MonthlyView", () => import("../src/components/plan/monthly-view"), "MonthlyView"],
    ["WeeklyView", () => import("../src/components/plan/weekly-view"), "WeeklyView"],
    ["DailyView", () => import("../src/components/plan/daily-view"), "DailyView"],
    ["CalendarView", () => import("../src/components/calendar/calendar-view"), "CalendarView"],
    ["AchievementsView", () => import("../src/components/achievements/achievements-view"), "AchievementsView"],
    ["FocusView", () => import("../src/components/focus/focus-view"), "FocusView"],
    ["ReadingView", () => import("../src/components/reading/reading-view"), "ReadingView"],
    ["LearningView", () => import("../src/components/learning/learning-view"), "LearningView"],
    ["AnalyticsView", () => import("../src/components/analytics/analytics-view"), "AnalyticsView"],
    ["JournalView", () => import("../src/components/journal/journal-view"), "JournalView"],
    ["SettingsView", () => import("../src/components/settings/settings-view"), "SettingsView"],
  ];

  for (const [label, loader, exportName] of views) {
    const mod = (await loader()) as Record<string, unknown>;
    const Component = mod[exportName] as React.ComponentType;
    if (!Component) {
      results.push({ name: `${label} exists`, ok: false, error: "export missing" });
      continue;
    }
    attempt(label, () => renderToString(withProvider(h(Component))));
  }

  const failures = results.filter((result) => !result.ok);
  for (const failure of failures) console.error(`FAIL ${failure.name}${failure.error ? ` — ${failure.error}` : ""}`);
  console.log(`\n${results.length - failures.length}/${results.length} components rendered`);
  process.exit(failures.length ? 1 : 0);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
