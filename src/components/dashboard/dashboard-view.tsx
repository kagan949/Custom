"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { format } from "date-fns";
import { motion } from "motion/react";
import {
  ArrowRight,
  BookOpen,
  CalendarCheck2,
  CircleCheckBig,
  Flame,
  GraduationCap,
  Plus,
  Sparkles,
  Target,
  Timer,
  TrendingUp,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { ProgressRing } from "@/components/shared/progress-ring";
import { TaskGroup } from "@/components/shared/task-row";
import { GoalMiniRow } from "@/components/shared/goal-card";
import { ChartCard, ChartEmpty } from "@/components/charts/chart-card";
import { GrowthChart } from "@/components/charts/growth-chart";
import { useAnalyticsData, useSettings } from "@/hooks/use-data";
import { useUIStore } from "@/store/ui-store";
import {
  computeStreak,
  daySeries,
  growthSeries,
  minutesInRange,
  periodProgress,
  tasksInRange,
  cumulativeGrowth,
} from "@/lib/analytics";
import { computeGoalProgress } from "@/lib/repo";
import {
  dateKey,
  lastNDays,
  monthKey,
  monthRange,
  parseKey,
  todayKey,
  weekKey,
  weekRange,
  yearKey,
  yearRange,
} from "@/lib/dates";
import { formatMinutes, formatHours, pct } from "@/lib/utils";
import { QuickTaskInput } from "./quick-task-input";

export function DashboardView() {
  const data = useAnalyticsData();
  const settings = useSettings();
  const openQuickAdd = useUIStore((s) => s.openQuickAdd);
  const [range, setRange] = useState<"4w" | "12w">("12w");

  const today = todayKey();
  const now = useMemo(() => new Date(), []);

  const stats = useMemo(() => {
    const week = weekRange(weekKey(now));
    const month = monthRange(monthKey(now));
    const year = yearRange(yearKey(now));

    const todayTasks = data.tasks.filter((t) => t.date === today);
    const weekProgress = periodProgress(data, "weekly", now);
    const monthProgress = periodProgress(data, "monthly", now);
    const yearProgress = periodProgress(data, "yearly", now);

    const learningMinutes = minutesInRange(data.sessions, month.start, month.end, ["learning"]);
    const readingMinutes = minutesInRange(data.sessions, month.start, month.end, ["reading"]);
    const yearLearning = minutesInRange(data.sessions, year.start, year.end, ["learning"]);
    const yearReading = minutesInRange(data.sessions, year.start, year.end, ["reading"]);
    const focusToday = minutesInRange(data.sessions, parseKey(today), parseKey(today));

    const activeGoals = data.goals
      .filter((g) => g.status === "active")
      .sort((a, b) => {
        const pa = computeGoalProgress(a, data.tasks).progress;
        const pb = computeGoalProgress(b, data.tasks).progress;
        return pb - pa;
      });
    const topGoals = activeGoals.slice(0, 3);

    const streak = computeStreak(data.tasks);
    const recentAchievements = [...data.achievements]
      .filter((a) => a.earnedAt)
      .sort((a, b) => (b.earnedAt ?? "").localeCompare(a.earnedAt ?? ""))
      .slice(0, 3);

    const series = daySeries(data.tasks, data.sessions, lastNDays(range === "4w" ? 28 : 84, now));
    const growth = growthSeries(data, 12, now);

    const doneToday = todayTasks.filter((t) => t.done).length;
    const weekDone = tasksInRange(data.tasks, week.start, week.end).filter((t) => t.done).length;
    const weekPlanned = tasksInRange(data.tasks, week.start, week.end).length;

    return {
      todayTasks,
      doneToday,
      weekProgress,
      monthProgress,
      yearProgress,
      learningMinutes,
      readingMinutes,
      yearLearning,
      yearReading,
      focusToday,
      activeGoals,
      topGoals,
      streak,
      recentAchievements,
      series,
      growth,
      weekDone,
      weekPlanned,
      cumulative: cumulativeGrowth(data, 12),
    };
  }, [data, today, now, range]);

  const upcoming = useMemo(
    () =>
      data.tasks
        .filter((t) => !t.done && t.date > today)
        .sort((a, b) => a.date.localeCompare(b.date))
        .slice(0, 4),
    [data.tasks, today],
  );

  if (!data.ready) return <DashboardSkeleton />;

  const greeting = getGreeting();
  const name = settings.userName?.trim();
  const totalTasks = data.tasks.length;
  const noDataAtAll =
    totalTasks === 0 && data.goals.length === 0 && data.sessions.length === 0;

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={format(now, "EEEE, d MMMM")}
        title={`${greeting}${name ? `, ${name}` : ""}`}
        description={
          noDataAtAll
            ? "Your system is ready. Add your first goal or task — everything you track feeds the analytics automatically."
            : stats.todayTasks.length > 0
              ? `${stats.doneToday} of ${stats.todayTasks.length} tasks done today · ${formatMinutes(stats.focusToday)} of deep work logged`
              : "No tasks planned for today yet. Add one and keep the streak alive."
        }
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => openQuickAdd("goal")}>
              <Target className="size-3.5" /> New goal
            </Button>
            <Button variant="accent" size="sm" onClick={() => openQuickAdd("task")}>
              <Plus className="size-3.5" /> New task
            </Button>
          </>
        }
      />

      {/* KPI row */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Tasks today"
          value={`${stats.doneToday}/${stats.todayTasks.length}`}
          hint={`${pct(stats.doneToday, stats.todayTasks.length)}% of today's plan`}
          icon={CalendarCheck2}
          accent="accent"
        />
        <StatCard
          label="Focus today"
          value={formatMinutes(stats.focusToday)}
          hint={`Target ${formatMinutes(settings.dailyMinutesTarget)}`}
          icon={Timer}
          accent="info"
        />
        <StatCard
          label="Current streak"
          value={`${stats.streak.current}d`}
          hint={`Best ${stats.streak.best} days`}
          icon={Flame}
          accent="warning"
        />
        <StatCard
          label="Active goals"
          value={stats.activeGoals.length}
          hint={`${data.goals.filter((g) => g.status === "completed").length} completed`}
          icon={Target}
          accent="success"
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-12">
        {/* left column */}
        <div className="space-y-4 xl:col-span-8">
          <Card>
            <CardHeader className="flex-row items-center justify-between pb-2">
              <div>
                <CardTitle>Today&apos;s tasks</CardTitle>
                <p className="mt-1 text-[12.5px] text-muted-foreground">
                  {stats.todayTasks.filter((t) => !t.done).length} open ·{" "}
                  {stats.doneToday} completed
                </p>
              </div>
              <Button variant="ghost" size="xs" asChild>
                <Link href="/daily-tasks">
                  All tasks <ArrowRight className="size-3" />
                </Link>
              </Button>
            </CardHeader>
            <CardContent className="space-y-3">
              <QuickTaskInput />
              {stats.todayTasks.length === 0 ? (
                <EmptyState
                  icon={CircleCheckBig}
                  title="Nothing planned for today"
                  description="Use the field above for a one-line capture, or open Quick add for dates, goals and estimates."
                  className="py-8"
                />
              ) : (
                <div className="space-y-4">
                  <TaskGroup
                    title="Open"
                    tasks={stats.todayTasks.filter((t) => !t.done)}
                    emptyLabel="Everything planned for today is done. 🎉"
                  />
                  {stats.doneToday > 0 && (
                    <TaskGroup
                      title="Completed"
                      tasks={stats.todayTasks.filter((t) => t.done)}
                    />
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          <div className="grid gap-4 sm:grid-cols-3">
            <PeriodCard
              title="This week"
              value={stats.weekProgress.rate}
              detail={`${stats.weekProgress.completed}/${stats.weekProgress.planned} tasks · ${formatMinutes(
                stats.weekProgress.minutes,
              )}`}
              href="/weekly-plan"
            />
            <PeriodCard
              title="This month"
              value={stats.monthProgress.rate}
              detail={`${stats.monthProgress.completed}/${stats.monthProgress.planned} tasks · ${formatMinutes(
                stats.monthProgress.minutes,
              )}`}
              href="/monthly-plan"
            />
            <PeriodCard
              title="This year"
              value={stats.yearProgress.rate}
              detail={`${stats.yearProgress.completed}/${stats.yearProgress.planned} tasks · ${formatMinutes(
                stats.yearProgress.minutes,
              )}`}
              href="/yearly-plan"
            />
          </div>

          <ChartCard
            title="Personal growth"
            description="Completed tasks weighted together with tracked deep-work time."
            actions={
              <div className="flex rounded-lg border border-border p-0.5">
                {(["4w", "12w"] as const).map((option) => (
                  <button
                    key={option}
                    type="button"
                    onClick={() => setRange(option)}
                    className={`rounded-md px-2 py-1 text-[11.5px] font-medium transition-colors ${
                      range === option
                        ? "bg-secondary text-foreground"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {option === "4w" ? "4 weeks" : "12 weeks"}
                  </button>
                ))}
              </div>
            }
            footer={
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11.5px] text-muted-foreground">
                <span>
                  Peak week{" "}
                  <span className="font-medium text-foreground">
                    {stats.growth.length
                      ? `${Math.max(...stats.growth.map((g) => g.score))} pts`
                      : "—"}
                  </span>
                </span>
                <span>
                  Total logged{" "}
                  <span className="font-medium text-foreground">
                    {formatMinutes(
                      stats.monthProgress.minutes + stats.weekProgress.minutes,
                    )}
                  </span>
                </span>
                <span className="ml-auto">
                  {data.sessions.length} sessions · {totalTasks} tasks all-time
                </span>
              </div>
            }
          >
            {stats.growth.some((point) => point.score > 0) ? (
              <GrowthChart data={stats.growth} />
            ) : (
              <ChartEmpty
                message="Your growth curve starts with your first session."
                hint="Complete a task or run the focus timer to plot real data."
              />
            )}
          </ChartCard>
        </div>

        {/* right column */}
        <div className="space-y-4 xl:col-span-4">
          <Card>
            <CardHeader className="flex-row items-center justify-between pb-2">
              <CardTitle>Main goals</CardTitle>
              <Button variant="ghost" size="xs" asChild>
                <Link href="/goals">
                  View all <ArrowRight className="size-3" />
                </Link>
              </Button>
            </CardHeader>
            <CardContent>
              {stats.topGoals.length === 0 ? (
                <EmptyState
                  icon={Target}
                  title="No active goals"
                  description="Set a yearly or monthly goal to give your daily tasks direction."
                  action={
                    <Button size="sm" variant="accent" onClick={() => openQuickAdd("goal")}>
                      <Plus className="size-3.5" /> Create goal
                    </Button>
                  }
                  className="py-6"
                />
              ) : (
                <div className="divide-y divide-border/60">
                  {stats.topGoals.map((goal) => (
                    <GoalMiniRow key={goal.id} goal={goal} />
                  ))}
                </div>
              )}
              {stats.activeGoals.length > 3 && (
                <p className="mt-1 pt-2 text-[11.5px] text-muted-foreground">
                  +{stats.activeGoals.length - 3} more active goals
                </p>
              )}
            </CardContent>
          </Card>

          <div className="grid grid-cols-2 gap-3">
            <Card className="gap-0 p-4">
              <div className="flex items-center gap-1.5 text-[11.5px] font-medium text-muted-foreground">
                <GraduationCap className="size-3.5 text-info" /> Learning
              </div>
              <p className="numeric mt-1.5 text-[21px] font-semibold leading-none">
                {formatHours(stats.learningMinutes)}
                <span className="ml-0.5 text-[12px] font-medium text-muted-foreground">h</span>
              </p>
              <p className="mt-1 text-[11px] text-muted-foreground">
                this month · {formatHours(stats.yearLearning)}h this year
              </p>
            </Card>
            <Card className="gap-0 p-4">
              <div className="flex items-center gap-1.5 text-[11.5px] font-medium text-muted-foreground">
                <BookOpen className="size-3.5 text-warning" /> Reading
              </div>
              <p className="numeric mt-1.5 text-[21px] font-semibold leading-none">
                {formatHours(stats.readingMinutes)}
                <span className="ml-0.5 text-[12px] font-medium text-muted-foreground">h</span>
              </p>
              <p className="mt-1 text-[11px] text-muted-foreground">
                this month · {formatHours(stats.yearReading)}h this year
              </p>
            </Card>
          </div>

          <Card>
            <CardHeader className="flex-row items-center justify-between pb-2">
              <CardTitle>Recent achievements</CardTitle>
              <Button variant="ghost" size="xs" asChild>
                <Link href="/achievements">
                  All <ArrowRight className="size-3" />
                </Link>
              </Button>
            </CardHeader>
            <CardContent>
              {stats.recentAchievements.length === 0 ? (
                <div className="rounded-lg border border-dashed border-border/80 px-3 py-4 text-center">
                  <Sparkles className="mx-auto size-4 text-muted-foreground" />
                  <p className="mt-1.5 text-[12px] text-muted-foreground">
                    No achievements earned yet.
                  </p>
                  <Button
                    variant="link"
                    size="xs"
                    className="mt-0.5"
                    asChild
                  >
                    <Link href="/achievements">Create a milestone →</Link>
                  </Button>
                </div>
              ) : (
                <div className="space-y-2">
                  {stats.recentAchievements.map((achievement) => (
                    <div key={achievement.id} className="flex items-start gap-2">
                      <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-warning/12 text-warning">
                        <Sparkles className="size-3" />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-[12.5px] font-medium">{achievement.title}</p>
                        <p className="text-[11px] text-muted-foreground">
                          {achievement.earnedAt
                            ? format(new Date(achievement.earnedAt), "MMM d, yyyy")
                            : ""}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {upcoming.length > 0 && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-[13.5px]">Up next</CardTitle>
              </CardHeader>
              <CardContent className="space-y-1.5">
                {upcoming.map((task) => (
                  <div key={task.id} className="flex items-center gap-2 text-[12.5px]">
                    <span className="size-1.5 shrink-0 rounded-full bg-accent/60" />
                    <span className="min-w-0 flex-1 truncate text-muted-foreground">{task.title}</span>
                    <span className="shrink-0 text-[11px] text-muted-foreground">
                      {format(parseKey(task.date), "EEE d")}
                    </span>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      <Card className="border-accent/25 bg-accent-soft/40">
        <CardContent className="flex flex-col items-start gap-3 px-5 py-4 sm:flex-row sm:items-center">
          <div className="grid size-9 shrink-0 place-items-center rounded-lg bg-accent/12 text-accent">
            <TrendingUp className="size-4" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-medium">
              {data.sessions.length === 0
                ? "Start your first focus session"
                : "Keep the momentum going"}
            </p>
            <p className="text-[12px] text-muted-foreground">
              {data.sessions.length === 0
                ? "The timer records your topic, duration and outcome — analytics use only real sessions."
                : `${data.sessions.length} sessions and ${formatMinutes(
                    data.sessions.reduce((sum, s) => sum + s.minutes, 0),
                  )} logged so far. Every session sharpens your analytics.`}
            </p>
          </div>
          <Button size="sm" variant="accent" asChild className="shrink-0">
            <Link href="/focus">
              <Timer className="size-3.5" /> Open focus timer
            </Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

function PeriodCard({
  title,
  value,
  detail,
  href,
}: {
  title: string;
  value: number;
  detail: string;
  href: string;
}) {
  return (
    <Link href={href} className="block">
      <motion.div whileHover={{ y: -2 }} transition={{ duration: 0.2 }}>
        <Card className="h-full gap-0 p-4 transition-colors hover:border-accent/40">
          <div className="flex items-center justify-between">
            <p className="text-[12px] font-medium text-muted-foreground">{title}</p>
            <ArrowRight className="size-3 text-muted-foreground/60" />
          </div>
          <div className="mt-3 flex items-center gap-3">
            <ProgressRing value={value} size={48} strokeWidth={5}>
              <span className="numeric text-[11px] font-semibold">{value}%</span>
            </ProgressRing>
            <p className="text-[11.5px] leading-snug text-muted-foreground">{detail}</p>
          </div>
        </Card>
      </motion.div>
    </Link>
  );
}

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 5) return "Late night";
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

function DashboardSkeleton() {
  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <Skeleton className="h-3 w-32" />
        <Skeleton className="h-7 w-64" />
        <Skeleton className="h-3 w-80" />
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-[92px] rounded-xl" />
        ))}
      </div>
      <div className="grid gap-4 xl:grid-cols-12">
        <div className="space-y-4 xl:col-span-8">
          <Skeleton className="h-[320px] rounded-xl" />
          <div className="grid gap-4 sm:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-[114px] rounded-xl" />
            ))}
          </div>
          <Skeleton className="h-[280px] rounded-xl" />
        </div>
        <div className="space-y-4 xl:col-span-4">
          <Skeleton className="h-[240px] rounded-xl" />
          <Skeleton className="h-[110px] rounded-xl" />
          <Skeleton className="h-[160px] rounded-xl" />
        </div>
      </div>
    </div>
  );
}

export { dateKey, todayKey };
