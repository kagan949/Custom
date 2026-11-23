"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { addDays, format, isSameDay } from "date-fns";
import {
  ArrowRight,
  CalendarCheck,
  CheckCircle2,
  CircleDashed,
  Flame,
  Plus,
  Target,
  Timer,
  TrendingUp,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { PeriodNav } from "@/components/shared/period-nav";
import { ProgressRing } from "@/components/shared/progress-ring";
import { TaskRow } from "@/components/shared/task-row";
import { GoalCard } from "@/components/shared/goal-card";
import { GoalDialog } from "@/components/forms/goal-dialog";
import { ChartCard, ChartEmpty } from "@/components/charts/chart-card";
import { TasksTrendChart } from "@/components/charts/tasks-chart";
import { CategoryDonut } from "@/components/charts/category-chart";
import { useAnalyticsData, useSettings } from "@/hooks/use-data";
import { useUIStore } from "@/store/ui-store";
import {
  categoryBreakdown,
  computeStreak,
  daySeries,
  minutesInRange,
  planVsActual,
  tasksInRange,
} from "@/lib/analytics";
import { computeGoalProgress } from "@/lib/repo";
import {
  dateKey,
  parseKey,
  shiftPeriod,
  todayKey,
  weekKey,
  weekRange,
} from "@/lib/dates";
import { formatMinutes, pct, cn } from "@/lib/utils";

export function WeeklyView() {
  const data = useAnalyticsData();
  const settings = useSettings();
  const anchor = useUIStore((s) => s.weekAnchor);
  const setAnchor = useUIStore((s) => s.setWeekAnchor);
  const openQuickAdd = useUIStore((s) => s.openQuickAdd);
  const [goalDialog, setGoalDialog] = useState(false);

  const key = anchor || weekKey();
  const range = useMemo(() => weekRange(key), [key]);

  const weekGoals = useMemo(
    () => data.goals.filter((goal) => goal.horizon === "weekly" && goal.periodKey === key),
    [data.goals, key],
  );

  const days = useMemo(
    () => Array.from({ length: 7 }, (_, index) => addDays(range.start, index)),
    [range],
  );

  const weekTasks = useMemo(
    () => tasksInRange(data.tasks, range.start, range.end),
    [data.tasks, range],
  );

  const summary = useMemo(() => {
    const completed = weekTasks.filter((task) => task.done).length;
    const minutes = minutesInRange(data.sessions, range.start, range.end);
    const learning = minutesInRange(data.sessions, range.start, range.end, ["learning"]);
    const reading = minutesInRange(data.sessions, range.start, range.end, ["reading"]);
    const streak = computeStreak(data.tasks);
    const plannedMinutes = weekTasks.reduce((sum, task) => sum + task.estimateMinutes, 0);
    return {
      total: weekTasks.length,
      completed,
      rate: weekTasks.length ? Math.round((completed / weekTasks.length) * 100) : 0,
      minutes,
      learning,
      reading,
      plannedMinutes,
      streak,
      goalProgress:
        weekGoals.length > 0
          ? Math.round(
              weekGoals.reduce((sum, goal) => sum + computeGoalProgress(goal, data.tasks).progress, 0) /
                weekGoals.length,
            )
          : 0,
    };
  }, [weekTasks, data, range, weekGoals]);

  const series = useMemo(
    () => daySeries(data.tasks, data.sessions, days.map((day) => dateKey(day))),
    [data, days],
  );

  const breakdown = useMemo(
    () => categoryBreakdown(data.sessions, data.tasks, data.categories, range.start, range.end),
    [data, range],
  );

  const comparison = useMemo(
    () => planVsActual(data.tasks, data.sessions, 8).slice(-8),
    [data],
  );

  const today = todayKey();
  const isCurrentWeek = weekKey() === key;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Weekly plan"
        description="One week at a time: daily load, weekly goals and the balance between planned and actual effort."
        actions={
          <>
            <PeriodNav
              label={`Week ${Number(key.split("-W")[1])}`}
              sublabel={`${format(range.start, "MMM d")} – ${format(range.end, "MMM d, yyyy")}`}
              onPrev={() => setAnchor(shiftPeriod("weekly", key, -1))}
              onNext={() => setAnchor(shiftPeriod("weekly", key, 1))}
              onToday={() => setAnchor(weekKey())}
              todayLabel="This week"
            />
            <Button variant="accent" size="sm" onClick={() => setGoalDialog(true)}>
              <Plus className="size-3.5" /> Weekly goal
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Weekly completion"
          value={`${summary.rate}%`}
          hint={`${summary.completed}/${summary.total} tasks`}
          icon={CheckCircle2}
        />
        <StatCard
          label="Tracked this week"
          value={formatMinutes(summary.minutes)}
          hint={`${formatMinutes(summary.learning)} learning · ${formatMinutes(summary.reading)} reading`}
          icon={Timer}
          accent="info"
        />
        <StatCard
          label="Planned effort"
          value={formatMinutes(summary.plannedMinutes)}
          hint={
            summary.minutes > summary.plannedMinutes
              ? "Logged more than planned"
              : `${formatMinutes(Math.max(0, summary.plannedMinutes - summary.minutes))} left to log`
          }
          icon={CalendarCheck}
          accent="warning"
        />
        <StatCard
          label="Streak"
          value={`${summary.streak.current}d`}
          hint={`Best ${summary.streak.best} days · weekly goal avg ${summary.goalProgress}%`}
          icon={Flame}
          accent="success"
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-12">
        <div className="xl:col-span-8">
          <Card>
            <CardHeader className="flex-row items-center justify-between pb-2">
              <div>
                <CardTitle>Week at a glance</CardTitle>
                <p className="mt-1 text-[12.5px] text-muted-foreground">
                  Each column is a day — click a card to open that day&apos;s plan
                </p>
              </div>
              <Badge variant={isCurrentWeek ? "accent" : "outline"}>
                {isCurrentWeek ? "Current week" : format(range.start, "yyyy")}
              </Badge>
            </CardHeader>
            <CardContent>
              <div className="-mx-1 flex gap-2 overflow-x-auto pb-1 no-scrollbar">
                {days.map((day) => {
                  const dayKeyValue = dateKey(day);
                  const dayTasks = data.tasks.filter((task) => task.date === dayKeyValue);
                  const done = dayTasks.filter((task) => task.done).length;
                  const minutes = minutesInRange(data.sessions, day, day);
                  const isToday = dayKeyValue === today;
                  const rate = dayTasks.length ? Math.round((done / dayTasks.length) * 100) : 0;
                  return (
                    <Link
                      key={dayKeyValue}
                      href="/daily-tasks"
                      onClick={() => useUIStore.getState().setDayAnchor(dayKeyValue)}
                      className={cn(
                        "min-w-[104px] flex-1 rounded-lg border px-2.5 py-2.5 transition-colors hover:border-accent/50",
                        isToday ? "border-accent/60 bg-accent-soft/40" : "border-border",
                      )}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[10.5px] font-medium uppercase tracking-wide text-muted-foreground">
                          {format(day, "EEE")}
                        </span>
                        {isSameDay(day, new Date()) && (
                          <span className="size-1.5 rounded-full bg-accent" />
                        )}
                      </div>
                      <p className="numeric mt-0.5 text-[16px] font-semibold leading-none">
                        {format(day, "d")}
                      </p>
                      <div className="mt-2">
                        <Progress value={rate} className="h-1" />
                        <p className="mt-1 text-[10.5px] tabular-nums text-muted-foreground">
                          {done}/{dayTasks.length} · {formatMinutes(minutes)}
                        </p>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-4 xl:col-span-4">
          <Card className="h-full">
            <CardHeader className="pb-2">
              <CardTitle>Weekly focus</CardTitle>
              <p className="text-[12.5px] text-muted-foreground">
                {weekGoals.length > 0
                  ? `${weekGoals.length} goals set for this week`
                  : "Give this week a clear theme"}
              </p>
            </CardHeader>
            <CardContent className="space-y-2">
              {weekGoals.length === 0 ? (
                <div className="rounded-lg border border-dashed border-border/80 px-3 py-5 text-center">
                  <Target className="mx-auto size-4 text-muted-foreground" />
                  <p className="mt-1.5 text-[12px] text-muted-foreground">
                    No weekly goals yet.
                  </p>
                  <Button variant="link" size="xs" onClick={() => setGoalDialog(true)}>
                    Set a weekly focus →
                  </Button>
                </div>
              ) : (
                weekGoals.map((goal) => {
                  const progress = computeGoalProgress(goal, data.tasks).progress;
                  return (
                    <div key={goal.id} className="rounded-lg border border-border/70 p-2.5">
                      <p className="text-[12.5px] font-medium leading-snug">{goal.title}</p>
                      <div className="mt-1.5 flex items-center gap-2">
                        <Progress value={progress} className="h-1 flex-1" />
                        <span className="numeric text-[10.5px] text-muted-foreground">{progress}%</span>
                      </div>
                    </div>
                  );
                })
              )}
              <div className="flex items-center gap-3 rounded-lg bg-secondary/50 p-2.5">
                <ProgressRing value={summary.rate} size={44} strokeWidth={5}>
                  <span className="numeric text-[10.5px] font-semibold">{summary.rate}%</span>
                </ProgressRing>
                <div className="text-[11.5px] leading-snug text-muted-foreground">
                  Weekly target: {settings.dailyTaskTarget * 7} tasks ·{" "}
                  {formatMinutes(settings.weeklyMinutesTarget)} of focus
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-12">
        <div className="space-y-4 xl:col-span-8">
          <Card>
            <CardHeader className="flex-row items-center justify-between pb-2">
              <CardTitle>Tasks by day</CardTitle>
              <Button variant="ghost" size="xs" onClick={() => openQuickAdd("task")}>
                <Plus className="size-3" /> Quick add
              </Button>
            </CardHeader>
            <CardContent className="space-y-3">
              {weekTasks.length === 0 ? (
                <EmptyState
                  icon={CircleDashed}
                  title="No tasks planned this week"
                  description="Add tasks to specific days so the week has structure — analytics depend on real plans."
                  action={
                    <Button size="sm" variant="accent" onClick={() => openQuickAdd("task")}>
                      <Plus className="size-3.5" /> Add a task
                    </Button>
                  }
                  className="py-8"
                />
              ) : (
                days.map((day) => {
                  const dayTasks = data.tasks
                    .filter((task) => task.date === dateKey(day))
                    .sort((a, b) => Number(a.done) - Number(b.done));
                  if (dayTasks.length === 0) return null;
                  return (
                    <div key={dateKey(day)}>
                      <div className="mb-1 flex items-center gap-2 px-2">
                        <p className="text-[11.5px] font-semibold uppercase tracking-wide text-muted-foreground">
                          {format(day, "EEEE")}
                        </p>
                        <span className="text-[11px] text-muted-foreground/70">{format(day, "MMM d")}</span>
                        {dateKey(day) === today && <Badge variant="accent">Today</Badge>}
                      </div>
                      <div className="space-y-0.5">
                        {dayTasks.map((task) => (
                          <TaskRow key={task.id} task={task} compact />
                        ))}
                      </div>
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>

          <div className="grid gap-4 sm:grid-cols-2">
            <ChartCard title="Planned vs actual" description="Last 8 weeks of tracked minutes">
              {comparison.some((row) => row.actualMinutes > 0 || row.plannedMinutes > 0) ? (
                <TasksTrendChart data={series} height={190} variant="bar" />
              ) : (
                <ChartEmpty message="No sessions logged yet" height={190} />
              )}
            </ChartCard>
            <ChartCard title="Time by category" description="This week">
              <CategoryDonut data={breakdown} height={150} />
            </ChartCard>
          </div>
        </div>

        <div className="space-y-4 xl:col-span-4">
          <ChartCard title="Daily completion" description="Tasks finished each day">
            {series.some((point) => point.completed > 0) ? (
              <TasksTrendChart data={series} height={180} />
            ) : (
              <ChartEmpty message="Nothing completed this week yet" height={180} />
            )}
          </ChartCard>

          <Card>
            <CardHeader className="flex-row items-center justify-between pb-2">
              <CardTitle className="text-[13.5px]">Goal pulse</CardTitle>
              <Button variant="ghost" size="xs" asChild>
                <Link href="/goals">
                  Goals <ArrowRight className="size-3" />
                </Link>
              </Button>
            </CardHeader>
            <CardContent className="space-y-1.5">
              {data.goals
                .filter((goal) => goal.status === "active")
                .slice(0, 4)
                .map((goal) => {
                  const progress = computeGoalProgress(goal, data.tasks).progress;
                  return (
                    <div key={goal.id} className="flex items-center gap-2">
                      <span className="min-w-0 flex-1 truncate text-[12px] text-muted-foreground">
                        {goal.title}
                      </span>
                      <span className="tabular-nums text-[11px] font-medium">{progress}%</span>
                    </div>
                  );
                })}
              {data.goals.filter((goal) => goal.status === "active").length === 0 && (
                <p className="py-2 text-center text-[12px] text-muted-foreground">
                  No active goals to track.
                </p>
              )}
              <div className="mt-2 flex items-center gap-1.5 rounded-md bg-secondary/50 px-2 py-1.5 text-[11px] text-muted-foreground">
                <TrendingUp className="size-3" />
                {summary.completed} tasks completed · {pct(summary.minutes, settings.weeklyMinutesTarget)}% of
                weekly time target
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {weekGoals.length > 0 && (
        <section className="space-y-2.5">
          <h2 className="text-[12px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
            Weekly goals
          </h2>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {weekGoals.map((goal) => (
              <GoalCard key={goal.id} goal={goal} dense />
            ))}
          </div>
        </section>
      )}

      <GoalDialog open={goalDialog} onOpenChange={setGoalDialog} defaultHorizon="weekly" />
      <span className="hidden">{parseKey(key).toString()}</span>
    </div>
  );
}
