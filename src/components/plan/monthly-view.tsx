"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { format } from "date-fns";
import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Plus,
  Target,
  Timer,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { PeriodNav } from "@/components/shared/period-nav";
import { TaskGroup } from "@/components/shared/task-row";
import { GoalDialog } from "@/components/forms/goal-dialog";
import { TaskDialog } from "@/components/forms/task-dialog";
import { ChartCard, ChartEmpty } from "@/components/charts/chart-card";
import { CategoryDonut } from "@/components/charts/category-chart";
import { MinutesTrendChart } from "@/components/charts/tasks-chart";
import { useAnalyticsData, useSettings } from "@/hooks/use-data";
import { useUIStore } from "@/store/ui-store";
import {
  categoryBreakdown,
  daySeries,
  minutesInRange,
  tasksInRange,
} from "@/lib/analytics";
import { computeGoalProgress } from "@/lib/repo";
import {
  daysInPeriod,
  monthKey,
  monthRange,
  parseKey,
  todayKey,
  weekKey,
  weekRange,
} from "@/lib/dates";
import { formatMinutes, pct } from "@/lib/utils";
import { cn } from "@/lib/utils";

export function MonthlyView() {
  const data = useAnalyticsData();
  const settings = useSettings();
  const anchor = useUIStore((s) => s.monthAnchor);
  const setAnchor = useUIStore((s) => s.setMonthAnchor);

  const [goalDialog, setGoalDialog] = useState(false);
  const [taskDialog, setTaskDialog] = useState(false);

  const key = anchor || monthKey();
  const range = useMemo(() => monthRange(key), [key]);
  const now = new Date();

  const monthGoals = useMemo(
    () => data.goals.filter((goal) => goal.horizon === "monthly" && goal.periodKey === key),
    [data.goals, key],
  );

  const summary = useMemo(() => {
    const tasks = tasksInRange(data.tasks, range.start, range.end);
    const completed = tasks.filter((task) => task.done);
    const minutes = minutesInRange(data.sessions, range.start, range.end);
    const avgGoal =
      monthGoals.length > 0
        ? Math.round(
            monthGoals.reduce((sum, goal) => sum + computeGoalProgress(goal, data.tasks).progress, 0) /
              monthGoals.length,
          )
        : 0;
    return {
      tasks: tasks.length,
      completed: completed.length,
      open: tasks.length - completed.length,
      rate: tasks.length ? Math.round((completed.length / tasks.length) * 100) : 0,
      minutes,
      avgGoal,
      sessions: data.sessions.filter(
        (session) => session.date >= format(range.start, "yyyy-MM-dd") && session.date <= format(range.end, "yyyy-MM-dd"),
      ).length,
    };
  }, [data, range, monthGoals]);

  const series = useMemo(() => {
    const days = daysInPeriod("monthly", key).map((day) => format(day, "yyyy-MM-dd"));
    return daySeries(data.tasks, data.sessions, days);
  }, [data, key]);

  const breakdown = useMemo(
    () => categoryBreakdown(data.sessions, data.tasks, data.categories, range.start, range.end),
    [data, range],
  );

  const weekRows = useMemo(() => {
    const days = daysInPeriod("monthly", key);
    const map = new Map<string, { key: string; label: string; tasks: number; done: number; minutes: number }>();
    for (const day of days) {
      const week = weekKey(day);
      const row = map.get(week) ?? {
        key: week,
        label: `W${Number(week.split("-W")[1])}`,
        tasks: 0,
        done: 0,
        minutes: 0,
      };
      const dayKey = format(day, "yyyy-MM-dd");
      const tasks = data.tasks.filter((task) => task.date === dayKey);
      row.tasks += tasks.length;
      row.done += tasks.filter((task) => task.done).length;
      row.minutes += data.sessions
        .filter((session) => session.date === dayKey)
        .reduce((sum, session) => sum + session.minutes, 0);
      map.set(week, row);
    }
    return [...map.values()];
  }, [data, key]);

  const openTasks = useMemo(
    () =>
      data.tasks
        .filter(
          (task) =>
            !task.done && task.date >= format(range.start, "yyyy-MM-dd") && task.date <= format(range.end, "yyyy-MM-dd"),
        )
        .sort((a, b) => a.date.localeCompare(b.date)),
    [data.tasks, range],
  );

  const isCurrentMonth = monthKey(now) === key;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Monthly plan"
        description="Set the monthly theme, move goals forward and see exactly where your hours went."
        actions={
          <>
            <PeriodNav
              label={format(range.start, "MMMM yyyy")}
              sublabel={`${format(range.start, "MMM d")} – ${format(range.end, "MMM d")}`}
              onPrev={() => setAnchor(monthKey(new Date(range.start.getFullYear(), range.start.getMonth() - 1, 1)))}
              onNext={() => setAnchor(monthKey(new Date(range.start.getFullYear(), range.start.getMonth() + 1, 1)))}
              onToday={() => setAnchor(monthKey())}
              todayLabel="This month"
            />
            <Button variant="accent" size="sm" onClick={() => setGoalDialog(true)}>
              <Plus className="size-3.5" /> Monthly goal
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Task completion"
          value={`${summary.rate}%`}
          hint={`${summary.completed}/${summary.tasks} tasks`}
          icon={CheckCircle2}
        />
        <StatCard
          label="Open tasks"
          value={summary.open}
          hint={isCurrentMonth ? "Still to do this month" : "Left unfinished"}
          icon={CalendarClock}
          accent="warning"
        />
        <StatCard
          label="Tracked time"
          value={formatMinutes(summary.minutes)}
          hint={`${summary.sessions} sessions`}
          icon={Timer}
          accent="info"
        />
        <StatCard
          label="Goal progress"
          value={`${summary.avgGoal}%`}
          hint={`${monthGoals.length} monthly goals`}
          icon={Target}
          accent="success"
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-12">
        <div className="space-y-4 xl:col-span-8">
          <ChartCard
            title="Daily rhythm"
            description="Tasks completed and minutes tracked per day"
          >
            {series.some((point) => point.completed > 0 || point.totalMinutes > 0) ? (
              <MinutesTrendChart data={series} height={210} />
            ) : (
              <ChartEmpty
                message="No activity this month yet"
                hint="Log a focus session or complete a task to populate this chart."
              />
            )}
          </ChartCard>

          <Card>
            <CardHeader className="flex-row items-center justify-between pb-2">
              <CardTitle>Open tasks</CardTitle>
              <Button variant="ghost" size="xs" onClick={() => setTaskDialog(true)}>
                <Plus className="size-3" /> Add
              </Button>
            </CardHeader>
            <CardContent>
              {openTasks.length === 0 ? (
                <EmptyState
                  icon={CheckCircle2}
                  title="Nothing open in this month"
                  description="All planned work is complete — or nothing was planned yet."
                  className="py-8"
                />
              ) : (
                <TaskGroup title="Scheduled" tasks={openTasks.slice(0, 14)} showDate />
              )}
              {openTasks.length > 14 && (
                <Button variant="link" size="xs" asChild className="mt-2">
                  <Link href="/daily-tasks">
                    {openTasks.length - 14} more tasks <ArrowRight className="size-3" />
                  </Link>
                </Button>
              )}
            </CardContent>
          </Card>

          <ChartCard title="Weeks in this month" description="Output per ISO week">
            <div className="space-y-2">
              {weekRows.map((week) => {
                const rate = week.tasks ? Math.round((week.done / week.tasks) * 100) : 0;
                return (
                  <div key={week.key} className="flex items-center gap-3">
                    <span className="w-9 shrink-0 text-[12px] font-medium">{week.label}</span>
                    <Progress value={rate} className="h-1.5 flex-1" />
                    <span className="w-24 shrink-0 text-right text-[11.5px] tabular-nums text-muted-foreground">
                      {week.done}/{week.tasks} · {formatMinutes(week.minutes)}
                    </span>
                  </div>
                );
              })}
            </div>
          </ChartCard>
        </div>

        <div className="space-y-4 xl:col-span-4">
          <ChartCard title="Where the time went" description="Minutes per category">
            <CategoryDonut data={breakdown} height={170} />
          </ChartCard>

          <Card>
            <CardHeader className="flex-row items-center justify-between pb-2">
              <CardTitle>Monthly goals</CardTitle>
              <Button variant="ghost" size="xs" asChild>
                <Link href="/goals">
                  All <ArrowRight className="size-3" />
                </Link>
              </Button>
            </CardHeader>
            <CardContent className="space-y-2">
              {monthGoals.length === 0 ? (
                <div className="rounded-lg border border-dashed border-border/80 px-3 py-5 text-center">
                  <Target className="mx-auto size-4 text-muted-foreground" />
                  <p className="mt-1.5 text-[12px] text-muted-foreground">
                    No monthly goals set yet.
                  </p>
                  <Button variant="link" size="xs" onClick={() => setGoalDialog(true)}>
                    Add the first one →
                  </Button>
                </div>
              ) : (
                monthGoals.map((goal) => {
                  const progress = computeGoalProgress(goal, data.tasks).progress;
                  return (
                    <div key={goal.id} className="rounded-lg border border-border/70 p-2.5">
                      <p className="truncate text-[12.5px] font-medium">{goal.title}</p>
                      <div className="mt-1.5 flex items-center gap-2">
                        <Progress value={progress} className="h-1 flex-1" />
                        <span className="numeric text-[10.5px] text-muted-foreground">{progress}%</span>
                      </div>
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-[13.5px]">Planning tips</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-[12px] leading-relaxed text-muted-foreground">
              <p>
                Pick <span className="font-medium text-foreground">3–5 monthly goals</span> — more than
                that dilutes focus.
              </p>
              <p>
                Break each one into weekly checkpoints, then link daily tasks. Progress then updates
                by itself.
              </p>
              <p>
                Compare planned minutes with actual tracked time:{" "}
                <span className="font-medium text-foreground">
                  {summary.minutes > 0 ? formatMinutes(summary.minutes) : "0m"}
                </span>{" "}
                logged so far.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>

      {openTasks.length > 0 && (
        <Card className="border-dashed">
          <CardContent className="flex flex-wrap items-center gap-3 px-4 py-3">
            <p className="flex-1 text-[12.5px] text-muted-foreground">
              Balance check: {summary.open} open tasks ·{" "}
              {monthGoals.filter((goal) => goal.status === "active").length} active monthly goals
            </p>
            <Button variant="outline" size="sm" asChild>
              <Link href="/weekly-plan">Break into weeks</Link>
            </Button>
          </CardContent>
        </Card>
      )}

      <GoalDialog open={goalDialog} onOpenChange={setGoalDialog} defaultHorizon="monthly" />
      <TaskDialog
        open={taskDialog}
        onOpenChange={setTaskDialog}
        defaults={{ date: todayKey() }}
      />
      <span className="hidden">
        {format(parseKey(`${key}-01`), "yyyy")}
        {weekRange(weekKey(now)).start.toISOString()}
        {settings.dailyTaskTarget}
        {cn("")}
        {pct(summary.completed, summary.tasks)}
      </span>
    </div>
  );
}
