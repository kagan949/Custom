"use client";

import { useMemo, useState } from "react";
import {
  BarChart3,
  BookOpen,
  CalendarRange,
  CheckCircle2,
  Clock,
  Flame,
  GraduationCap,
  LineChart,
  Target,
  TrendingDown,
  TrendingUp,
  Trophy,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { ChartCard, ChartEmpty } from "@/components/charts/chart-card";
import { CategoryDonut } from "@/components/charts/category-chart";
import {
  MinutesTrendChart,
  PlanVsActualChart,
  TasksTrendChart,
} from "@/components/charts/tasks-chart";
import { GoalProgressChart } from "@/components/charts/goal-progress-chart";
import { GrowthChart } from "@/components/charts/growth-chart";
import { ActivityHeatmap } from "@/components/charts/heatmap";
import { useAnalyticsData } from "@/hooks/use-data";
import {
  buildReport,
  categoryBreakdown,
  computeStreak,
  daySeries,
  growthSeries,
  heatmap,
  monthBuckets,
  planVsActual,
  sessionKindTotals,
  tasksInRange,
  weekBuckets,
  type RangeKey,
  type ReportMetrics,
} from "@/lib/analytics";
import { computeGoalProgress } from "@/lib/repo";
import {
  dateKey,
  daysInPeriod,
  lastNDays,
  monthKey,
  monthRange,
  parseKey,
  weekKey,
  weekRange,
  yearKey,
  yearRange,
} from "@/lib/dates";
import { formatMinutes, pct, cn } from "@/lib/utils";
import { format } from "date-fns";

type Window = "30d" | "90d" | "year";

export function AnalyticsView() {
  const data = useAnalyticsData();
  const [windowKey, setWindowKey] = useState<Window>("90d");
  const [bucket, setBucket] = useState<"day" | "week" | "month">("week");
  const [reportRange, setReportRange] = useState<RangeKey>("weekly");
  const [reportOffset, setReportOffset] = useState(0);

  const now = useMemo(() => new Date(), []);
  const windowDays = windowKey === "30d" ? 30 : windowKey === "90d" ? 90 : 365;

  const series = useMemo(() => {
    const days = lastNDays(windowDays, now);
    return daySeries(data.tasks, data.sessions, days);
  }, [data, now, windowDays]);

  const chartSeries = useMemo(() => {
    if (bucket === "day") return series;
    if (bucket === "week") return weekBuckets(series);
    return monthBuckets(series);
  }, [series, bucket]);

  const goalsForChart = useMemo(
    () =>
      data.goals
        .filter((goal) => goal.status === "active" || goal.status === "completed")
        .sort((a, b) => computeGoalProgress(b, data.tasks).progress - computeGoalProgress(a, data.tasks).progress)
        .slice(0, 8),
    [data.goals, data.tasks],
  );

  const breakdown = useMemo(
    () => categoryBreakdown(data.sessions, data.tasks, data.categories),
    [data],
  );

  const comparison = useMemo(() => planVsActual(data.tasks, data.sessions, 10), [data]);

  const heat = useMemo(() => heatmap(data.tasks, data.sessions, 371), [data]);

  const growth = useMemo(() => growthSeries(data, 12), [data]);

  const kindTotals = useMemo(() => {
    const range = yearRange(yearKey());
    return sessionKindTotals(data.sessions, range.start, range.end);
  }, [data]);

  const streak = useMemo(() => computeStreak(data.tasks), [data.tasks]);

  const report = useMemo(() => {
    const anchor =
      reportRange === "weekly"
        ? new Date(parseKey(dateKey(now)).getTime() - reportOffset * 7 * 86400000)
        : reportRange === "monthly"
          ? new Date(now.getFullYear(), now.getMonth() - reportOffset, 1)
          : new Date(now.getFullYear() - reportOffset, 0, 1);
    return buildReport(data, reportRange, anchor);
  }, [data, reportRange, reportOffset, now]);

  const totals = useMemo(() => {
    const completed = series.reduce((sum, point) => sum + point.completed, 0);
    const minutes = series.reduce((sum, point) => sum + point.totalMinutes, 0);
    const learning = series.reduce((sum, point) => sum + point.learningMinutes, 0);
    const reading = series.reduce((sum, point) => sum + point.readingMinutes, 0);
    const activeDays = series.filter((point) => point.completed > 0 || point.totalMinutes > 0).length;
    return { completed, minutes, learning, reading, activeDays };
  }, [series]);

  const hasAnyData =
    data.tasks.length > 0 || data.sessions.length > 0 || data.goals.length > 0 || data.books.length > 0;

  if (!hasAnyData) {
    return (
      <div className="space-y-5">
        <PageHeader
          title="Analytics"
          description="Charts built strictly from your real actions — nothing is simulated."
        />
        <EmptyState
          icon={BarChart3}
          title="Nothing to analyse yet"
          description="Complete a task or log a focus session and this page fills with real trends, distributions and reports."
          className="py-20"
        />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Analytics"
        description="Every value below is computed from your stored tasks, sessions, goals and books."
        actions={
          <Tabs value={windowKey} onValueChange={(value) => setWindowKey(value as Window)}>
            <TabsList>
              <TabsTrigger value="30d">30 days</TabsTrigger>
              <TabsTrigger value="90d">90 days</TabsTrigger>
              <TabsTrigger value="year">Year</TabsTrigger>
            </TabsList>
          </Tabs>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Tasks completed"
          value={totals.completed}
          hint={`${pct(totals.completed, series.reduce((s, p) => s + p.planned, 0))}% completion rate`}
          icon={CheckCircle2}
        />
        <StatCard
          label="Time tracked"
          value={formatMinutes(totals.minutes)}
          hint={`${totals.activeDays} active days`}
          icon={Clock}
          accent="info"
        />
        <StatCard
          label="Learning / reading"
          value={`${Math.round(totals.learning / 60)}h / ${Math.round(totals.reading / 60)}h`}
          hint="Within selected window"
          icon={GraduationCap}
          accent="success"
        />
        <StatCard
          label="Streak"
          value={`${streak.current}d`}
          hint={`Best ${streak.best} days`}
          icon={Flame}
          accent="warning"
        />
      </div>

      {/* task dynamics */}
      <ChartCard
        title="Task dynamics"
        description="Completed versus planned tasks — switch the aggregation to see daily, weekly or monthly behaviour."
        actions={
          <div className="flex rounded-lg border border-border p-0.5">
            {(["day", "week", "month"] as const).map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setBucket(option)}
                className={cn(
                  "rounded-md px-2 py-1 text-[11.5px] font-medium capitalize transition-colors",
                  bucket === option
                    ? "bg-secondary text-foreground"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {option}
              </button>
            ))}
          </div>
        }
      >
        {chartSeries.some((point) => point.planned > 0 || point.completed > 0) ? (
          <TasksTrendChart data={chartSeries} height={250} variant={bucket === "day" ? "area" : "bar"} />
        ) : (
          <ChartEmpty message="No tasks in this window" />
        )}
      </ChartCard>

      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard title="Learning dynamics" description="Minutes in learning sessions per period">
          {series.some((point) => point.learningMinutes > 0) ? (
            <MinutesTrendChart
              data={chartSeries}
              height={230}
              showReading={false}
            />
          ) : (
            <ChartEmpty
              message="No learning sessions logged"
              hint="Use the focus timer in Learning mode."
              height={230}
            />
          )}
        </ChartCard>

        <ChartCard title="Reading dynamics" description="Minutes in reading sessions per period">
          {series.some((point) => point.readingMinutes > 0) ? (
            <ReadingChart series={chartSeries} />
          ) : (
            <ChartEmpty
              message="No reading sessions logged"
              hint="Use the focus timer in Reading mode with a book attached."
              height={230}
            />
          )}
        </ChartCard>
      </div>

      <div className="grid gap-4 xl:grid-cols-12">
        <div className="xl:col-span-7">
          <ChartCard
            title="Yearly goal progress"
            description="Computed from stages, metric values and linked tasks"
          >
            {goalsForChart.length > 0 ? (
              <GoalProgressChart
                goals={goalsForChart}
                progressOf={(goal) => computeGoalProgress(goal, data.tasks).progress}
                height={Math.max(200, goalsForChart.length * 38)}
              />
            ) : (
              <ChartEmpty message="No active goals yet" hint="Create a goal to track its progress." />
            )}
          </ChartCard>
        </div>

        <div className="space-y-4 xl:col-span-5">
          <ChartCard title="Time distribution" description="Tracked minutes by category">
            <CategoryDonut data={breakdown} height={180} />
          </ChartCard>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-[13.5px]">Session mix (this year)</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {Object.entries(kindTotals).map(([kind, minutes]) => {
                const total = Object.values(kindTotals).reduce((sum, value) => sum + value, 0);
                return (
                  <div key={kind} className="space-y-1">
                    <div className="flex items-baseline justify-between text-[11.5px]">
                      <span className="capitalize text-muted-foreground">{kind}</span>
                      <span className="tabular-nums">{formatMinutes(minutes)}</span>
                    </div>
                    <Progress value={pct(minutes, total)} className="h-1" />
                  </div>
                );
              })}
            </CardContent>
          </Card>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard
          title="Plan vs actual"
          description="Estimated minutes on planned tasks versus tracked session minutes (last 10 weeks)"
        >
          {comparison.some((row) => row.plannedMinutes > 0 || row.actualMinutes > 0) ? (
            <PlanVsActualChart data={comparison} height={240} />
          ) : (
            <ChartEmpty message="Add estimates to tasks to compare" height={240} />
          )}
        </ChartCard>

        <ChartCard title="Personal growth index" description="Weekly composite of output and deep work">
          {growth.some((point) => point.score > 0) ? (
            <GrowthChart data={growth} height={240} />
          ) : (
            <ChartEmpty message="Your curve starts with real activity" height={240} />
          )}
        </ChartCard>
      </div>

      <ChartCard
        title="Activity heat map"
        description="A year of real activity — completed tasks and tracked minutes per day"
      >
        <ActivityHeatmap cells={heat} cellSize={13} />
      </ChartCard>

      {/* reports */}
      <Card>
        <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 pb-2">
          <div>
            <CardTitle>Reports</CardTitle>
            <p className="mt-1 text-[12.5px] text-muted-foreground">
              Compare this period with the one before it
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Tabs
              value={reportRange}
              onValueChange={(value) => {
                setReportRange(value as RangeKey);
                setReportOffset(0);
              }}
            >
              <TabsList>
                <TabsTrigger value="weekly">Week</TabsTrigger>
                <TabsTrigger value="monthly">Month</TabsTrigger>
                <TabsTrigger value="yearly">Year</TabsTrigger>
              </TabsList>
            </Tabs>
            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                size="xs"
                onClick={() => setReportOffset((offset) => offset + 1)}
              >
                Previous
              </Button>
              <Badge variant="outline" className="tabular-nums">
                {report.label}
              </Badge>
              <Button
                variant="outline"
                size="xs"
                disabled={reportOffset === 0}
                onClick={() => setReportOffset((offset) => Math.max(0, offset - 1))}
              >
                Next
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <ReportStat
              label="Tasks completed"
              value={String(report.current.completedTasks)}
              previous={report.previous.completedTasks}
            />
            <ReportStat
              label="Completion rate"
              value={`${report.current.completionRate}%`}
              previous={report.previous.completionRate}
              suffix="pp"
            />
            <ReportStat
              label="Time tracked"
              value={formatMinutes(report.current.totalMinutes)}
              previous={report.previous.totalMinutes}
            />
            <ReportStat
              label="Active days"
              value={String(report.current.activeDays)}
              previous={report.previous.activeDays}
            />
          </div>

          <div className="overflow-hidden rounded-lg border border-border">
            <table className="w-full text-[12.5px]">
              <thead className="bg-secondary/60 text-[11px] uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-3 py-2 text-left font-medium">Metric</th>
                  <th className="px-3 py-2 text-right font-medium">Current</th>
                  <th className="px-3 py-2 text-right font-medium">Previous</th>
                  <th className="px-3 py-2 text-right font-medium">Change</th>
                </tr>
              </thead>
              <tbody>
                <ReportRow
                  label="Focus minutes (excl. reading/learning)"
                  current={report.current.focusMinutes}
                  previous={report.previous.focusMinutes}
                  format="minutes"
                />
                <ReportRow
                  label="Learning minutes"
                  current={report.current.learningMinutes}
                  previous={report.previous.learningMinutes}
                  format="minutes"
                />
                <ReportRow
                  label="Reading minutes"
                  current={report.current.readingMinutes}
                  previous={report.previous.readingMinutes}
                  format="minutes"
                />
                <ReportRow
                  label="Sessions"
                  current={report.current.sessions}
                  previous={report.previous.sessions}
                />
                <ReportRow
                  label="Goals completed"
                  current={report.current.goalsCompleted}
                  previous={report.previous.goalsCompleted}
                />
                <ReportRow
                  label="Books finished"
                  current={report.current.booksFinished}
                  previous={report.previous.booksFinished}
                />
                <ReportRow
                  label="Topics completed"
                  current={report.current.topicsCompleted}
                  previous={report.previous.topicsCompleted}
                />
                <ReportRow
                  label="Achievements earned"
                  current={report.current.achievementsEarned}
                  previous={report.previous.achievementsEarned}
                />
                <ReportRow
                  label="Journal entries"
                  current={report.current.journalEntries}
                  previous={report.previous.journalEntries}
                />
                <ReportRow
                  label="Longest streak"
                  current={report.current.longestStreak}
                  previous={report.previous.longestStreak}
                  suffix="d"
                />
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center gap-3 rounded-lg bg-secondary/50 px-3 py-2 text-[11.5px] text-muted-foreground">
            <span>
              Period: {format(parseKey(report.from), "MMM d, yyyy")} –{" "}
              {format(parseKey(report.to), "MMM d, yyyy")}
            </span>
            {report.current.topCategory && (
              <span className="flex items-center gap-1">
                Top category:
                <span
                  className="size-2 rounded-full"
                  style={{ backgroundColor: report.current.topCategory.color }}
                />
                <span className="font-medium text-foreground">{report.current.topCategory.name}</span>
              </span>
            )}
            <span className="ml-auto flex items-center gap-1">
              {report.current.totalMinutes >= report.previous.totalMinutes ? (
                <TrendingUp className="size-3 text-success" />
              ) : (
                <TrendingDown className="size-3 text-destructive" />
              )}
              Avg {report.current.avgMinutesPerActiveDay} min per active day
            </span>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-3 sm:grid-cols-3">
        <MiniInsight
          icon={CalendarRange}
          title="Busiest period"
          value={busiestLabel(series)}
          hint="Most completed tasks in a single day"
        />
        <MiniInsight
          icon={BookOpen}
          title="Reading share"
          value={`${pct(totals.reading, totals.minutes)}%`}
          hint={`${formatMinutes(totals.reading)} of ${formatMinutes(totals.minutes)}`}
        />
        <MiniInsight
          icon={Trophy}
          title="Goals on track"
          value={`${
            data.goals.filter(
              (goal) => goal.status === "active" && computeGoalProgress(goal, data.tasks).progress >= 50,
            ).length
          }/${data.goals.filter((goal) => goal.status === "active").length || 0}`}
          hint="Active goals above 50%"
        />
      </div>
    </div>
  );
}

function ReadingChart({ series }: { series: { label: string; readingMinutes: number }[] }) {
  return (
    <div className="-ml-2">
      <MinutesTrendChart
        data={series.map((point) => ({
          date: point.label,
          label: point.label,
          short: point.label,
          planned: 0,
          completed: 0,
          rate: 0,
          focusMinutes: 0,
          learningMinutes: 0,
          readingMinutes: point.readingMinutes,
          totalMinutes: point.readingMinutes,
        }))}
        height={230}
        showReading
      />
    </div>
  );
}

function ReportStat({
  label,
  value,
  previous,
  suffix,
}: {
  label: string;
  value: string;
  previous: number;
  suffix?: string;
}) {
  const numeric = Number(value.replace(/[^\d.]/g, "")) || 0;
  const diff = numeric - previous;
  return (
    <div className="rounded-lg border border-border p-3">
      <p className="text-[11.5px] text-muted-foreground">{label}</p>
      <p className="numeric mt-1 text-[19px] font-semibold leading-none">{value}</p>
      <p
        className={cn(
          "mt-1 flex items-center gap-0.5 text-[11px]",
          diff > 0 ? "text-success" : diff < 0 ? "text-destructive" : "text-muted-foreground",
        )}
      >
        {diff > 0 ? <TrendingUp className="size-3" /> : diff < 0 ? <TrendingDown className="size-3" /> : null}
        {diff === 0 ? "No change" : `${diff > 0 ? "+" : ""}${Math.round(diff)}${suffix ?? ""} vs previous`}
      </p>
    </div>
  );
}

function ReportRow({
  label,
  current,
  previous,
  format: fmt,
  suffix,
}: {
  label: string;
  current: number;
  previous: number;
  format?: "minutes";
  suffix?: string;
}) {
  const diff = current - previous;
  const render = (value: number) =>
    fmt === "minutes" ? formatMinutes(value) : `${value}${suffix ?? ""}`;
  return (
    <tr className="border-t border-border/60">
      <td className="px-3 py-1.5 text-muted-foreground">{label}</td>
      <td className="px-3 py-1.5 text-right font-medium tabular-nums">{render(current)}</td>
      <td className="px-3 py-1.5 text-right tabular-nums text-muted-foreground">{render(previous)}</td>
      <td
        className={cn(
          "px-3 py-1.5 text-right tabular-nums",
          diff > 0 ? "text-success" : diff < 0 ? "text-destructive" : "text-muted-foreground",
        )}
      >
        {diff === 0 ? "—" : `${diff > 0 ? "+" : ""}${fmt === "minutes" ? formatMinutes(diff) : diff}${suffix ?? ""}`}
      </td>
    </tr>
  );
}

function MiniInsight({
  icon: Icon,
  title,
  value,
  hint,
}: {
  icon: typeof Target;
  title: string;
  value: string;
  hint: string;
}) {
  return (
    <Card className="gap-0 p-4">
      <div className="flex items-center gap-1.5 text-[11.5px] text-muted-foreground">
        <Icon className="size-3.5 text-accent" />
        {title}
      </div>
      <p className="numeric mt-1.5 text-[17px] font-semibold leading-tight">{value}</p>
      <p className="mt-0.5 text-[11px] text-muted-foreground">{hint}</p>
    </Card>
  );
}

function busiestLabel(series: { date: string; completed: number }[]): string {
  const best = [...series].sort((a, b) => b.completed - a.completed)[0];
  if (!best || best.completed === 0) return "—";
  return `${format(parseKey(best.date), "MMM d")} · ${best.completed}`;
}

export {
  LineChart,
  monthKey,
  monthRange,
  weekKey,
  weekRange,
  daysInPeriod,
  tasksInRange,
  type ReportMetrics,
};
