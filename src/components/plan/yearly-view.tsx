"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { format } from "date-fns";
import {
  ArrowRight,
  CalendarRange,
  ChevronRight,
  Flag,
  Plus,
  Target,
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
import { GoalCard } from "@/components/shared/goal-card";
import { GoalDialog } from "@/components/forms/goal-dialog";
import { ChartCard, ChartEmpty } from "@/components/charts/chart-card";
import { TasksTrendChart } from "@/components/charts/tasks-chart";
import { ActivityHeatmap } from "@/components/charts/heatmap";
import { useAnalyticsData } from "@/hooks/use-data";
import { useUIStore } from "@/store/ui-store";
import {
  daySeries,
  heatmap,
  minutesInRange,
  monthsOfYear,
  tasksInRange,
  weekBuckets,
} from "@/lib/analytics";
import { computeGoalProgress } from "@/lib/repo";
import { monthKey, monthRange, parseKey, yearKey, yearRange } from "@/lib/dates";
import { formatMinutes, pct } from "@/lib/utils";

export function YearlyView() {
  const data = useAnalyticsData();
  const yearAnchor = useUIStore((s) => s.yearAnchor);
  const setYearAnchor = useUIStore((s) => s.setYearAnchor);
  const openQuickAdd = useUIStore((s) => s.openQuickAdd);
  const [goalDialog, setGoalDialog] = useState(false);

  const year = yearAnchor || yearKey();
  const range = useMemo(() => yearRange(year), [year]);
  const months = useMemo(() => monthsOfYear(year), [year]);

  const yearGoals = useMemo(
    () => data.goals.filter((goal) => goal.horizon === "yearly" && goal.periodKey === year),
    [data.goals, year],
  );

  const summary = useMemo(() => {
    const tasks = tasksInRange(data.tasks, range.start, range.end);
    const completed = tasks.filter((task) => task.done).length;
    const minutes = minutesInRange(data.sessions, range.start, range.end);
    const learning = minutesInRange(data.sessions, range.start, range.end, ["learning"]);
    const reading = minutesInRange(data.sessions, range.start, range.end, ["reading"]);
    const activeGoals = yearGoals.filter((goal) => goal.status === "active").length;
    const completedGoals = yearGoals.filter((goal) => goal.status === "completed").length;
    const avgGoal =
      yearGoals.length > 0
        ? Math.round(
            yearGoals.reduce((sum, goal) => sum + computeGoalProgress(goal, data.tasks).progress, 0) /
              yearGoals.length,
          )
        : 0;
    return { tasks: tasks.length, completed, minutes, learning, reading, activeGoals, completedGoals, avgGoal };
  }, [data, range, yearGoals]);

  const monthlyRows = useMemo(
    () =>
      months.map((month) => {
        const monthRangeValue = monthRange(month.key);
        const tasks = tasksInRange(data.tasks, monthRangeValue.start, monthRangeValue.end);
        const completed = tasks.filter((task) => task.done).length;
        const minutes = minutesInRange(data.sessions, monthRangeValue.start, monthRangeValue.end);
        const goals = data.goals.filter(
          (goal) => goal.horizon === "monthly" && goal.periodKey === month.key,
        );
        return {
          ...month,
          tasks: tasks.length,
          completed,
          minutes,
          rate: tasks.length ? Math.round((completed / tasks.length) * 100) : 0,
          goalCount: goals.length,
        };
      }),
    [data, months],
  );

  const chartData = useMemo(() => {
    const days = daySeries(data.tasks, data.sessions, []);
    void days;
    const weeks = weekBuckets(
      // build a full-year day series so empty weeks still appear
      buildDaySeries(data, range.start, range.end),
    );
    return weeks;
  }, [data, range]);

  const heat = useMemo(() => heatmap(data.tasks, data.sessions, 371, range.end), [data, range.end]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Yearly plan"
        description="The full-year picture: month-by-month output, yearly goals and the seasonal rhythm of your effort."
        actions={
          <>
            <PeriodNav
              label={year}
              sublabel="Calendar year"
              onPrev={() => setYearAnchor(String(Number(year) - 1))}
              onNext={() => setYearAnchor(String(Number(year) + 1))}
              onToday={() => setYearAnchor(yearKey())}
              todayLabel="This year"
            />
            <Button variant="accent" size="sm" onClick={() => setGoalDialog(true)}>
              <Plus className="size-3.5" /> Yearly goal
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Tasks completed"
          value={summary.completed}
          hint={`${summary.tasks} planned · ${pct(summary.completed, summary.tasks)}% rate`}
          icon={Flag}
        />
        <StatCard
          label="Time tracked"
          value={formatMinutes(summary.minutes)}
          hint={`${formatMinutes(summary.learning)} learning · ${formatMinutes(summary.reading)} reading`}
          icon={TrendingUp}
          accent="info"
        />
        <StatCard
          label="Yearly goals"
          value={`${summary.completedGoals}/${yearGoals.length}`}
          hint={`${summary.activeGoals} still active`}
          icon={Target}
          accent="success"
        />
        <StatCard
          label="Average goal progress"
          value={`${summary.avgGoal}%`}
          hint={`${months.filter((m) => new Date(m.start) <= new Date()).length} months elapsed`}
          icon={CalendarRange}
          accent="warning"
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-12">
        <div className="xl:col-span-7">
          <Card className="h-full">
            <CardHeader className="flex-row items-center justify-between pb-2">
              <div>
                <CardTitle>Months of {year}</CardTitle>
                <p className="mt-1 text-[12.5px] text-muted-foreground">
                  Output, tracked time and monthly goals
                </p>
              </div>
            </CardHeader>
            <CardContent className="space-y-1">
              {monthlyRows.map((month) => (
                <Link
                  key={month.key}
                  href="/monthly-plan"
                  onClick={() => useUIStore.getState().setMonthAnchor(month.key)}
                  className="group flex items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-secondary/60"
                >
                  <span className="w-8 shrink-0 text-[12.5px] font-medium">{month.label}</span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between text-[11.5px] text-muted-foreground">
                      <span>
                        {month.completed}/{month.tasks} tasks
                        {month.goalCount > 0 && ` · ${month.goalCount} goals`}
                      </span>
                      <span className="tabular-nums">{formatMinutes(month.minutes)}</span>
                    </div>
                    <Progress value={month.rate} className="mt-1 h-1.5" />
                  </div>
                  <span className="w-9 shrink-0 text-right text-[11.5px] tabular-nums text-muted-foreground">
                    {month.rate}%
                  </span>
                  <ChevronRight className="size-3.5 shrink-0 text-muted-foreground/40 transition-transform group-hover:translate-x-0.5" />
                </Link>
              ))}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-4 xl:col-span-5">
          <ChartCard
            title="Weekly output across the year"
            description="Completed tasks per ISO week"
          >
            {chartData.some((week) => week.completed > 0) ? (
              <TasksTrendChart data={chartData} height={196} variant="bar" />
            ) : (
              <ChartEmpty
                message="No completed tasks in this year yet"
                hint="Weekly bars fill in as you complete work."
                height={196}
              />
            )}
          </ChartCard>

          <ChartCard title="Activity heat map" description="Completed tasks and tracked time per day">
            <ActivityHeatmap cells={heat} cellSize={10} />
          </ChartCard>
        </div>
      </div>

      <section className="space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h2 className="text-[12px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
              Goals for {year}
            </h2>
            <Badge variant="outline">{yearGoals.length}</Badge>
          </div>
          <Button variant="ghost" size="xs" asChild>
            <Link href="/goals">
              All goals <ArrowRight className="size-3" />
            </Link>
          </Button>
        </div>
        {yearGoals.length === 0 ? (
          <EmptyState
            icon={Target}
            title={`No yearly goals for ${year}`}
            description="Yearly goals give the whole system its direction. Aim for a handful of meaningful outcomes."
            action={
              <Button size="sm" variant="accent" onClick={() => setGoalDialog(true)}>
                <Plus className="size-3.5" /> Add a yearly goal
              </Button>
            }
            className="py-10"
          />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {yearGoals.map((goal) => (
              <GoalCard key={goal.id} goal={goal} />
            ))}
          </div>
        )}
      </section>

      <GoalDialog
        open={goalDialog}
        onOpenChange={setGoalDialog}
        defaultHorizon="yearly"
      />
      <p className="text-center text-[11.5px] text-muted-foreground">
        Tip: yearly goals inherit progress from their stages, metric values and linked tasks — no manual
        bookkeeping. {" "}
        <button
          type="button"
          className="text-accent hover:underline"
          onClick={() => openQuickAdd("goal")}
        >
          quick-add a goal
        </button>
      </p>
      <span className="hidden">{format(parseKey(`${year}-01-01`), "yyyy")}</span>
      <span className="hidden">{monthKey(parseKey(`${year}-01-01`))}</span>
    </div>
  );
}

function buildDaySeries(
  data: ReturnType<typeof useAnalyticsData>,
  start: Date,
  end: Date,
) {
  const days: string[] = [];
  const cursor = new Date(start);
  while (cursor <= end) {
    days.push(format(cursor, "yyyy-MM-dd"));
    cursor.setDate(cursor.getDate() + 1);
  }
  return daySeries(data.tasks, data.sessions, days);
}
