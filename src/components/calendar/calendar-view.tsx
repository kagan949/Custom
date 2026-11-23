"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  addMonths,
  addWeeks,
  eachDayOfInterval,
  endOfWeek,
  format,
  isSameMonth,
  isToday,
  startOfWeek,
} from "date-fns";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  Grid3x3,
  ListTodo,
  Plus,
  Timer,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PageHeader } from "@/components/shared/page-header";
import { TaskRow } from "@/components/shared/task-row";
import { TaskDialog } from "@/components/forms/task-dialog";
import { ChartCard } from "@/components/charts/chart-card";
import { useAnalyticsData } from "@/hooks/use-data";
import { useUIStore } from "@/store/ui-store";
import { daySeries, minutesInRange } from "@/lib/analytics";
import { WEEK_OPTS, dateKey, monthGrid, monthKey, monthRange, parseKey, todayKey, weekKey, weekRange } from "@/lib/dates";
import { cn, formatMinutes } from "@/lib/utils";

type ViewMode = "month" | "week";

export function CalendarView() {
  const data = useAnalyticsData();
  const openQuickAdd = useUIStore((s) => s.openQuickAdd);
  const [mode, setMode] = useState<ViewMode>("month");
  const [cursor, setCursor] = useState(() => new Date());
  const [selected, setSelected] = useState(todayKey());
  const [taskDialog, setTaskDialog] = useState(false);

  const days = useMemo(() => {
    if (mode === "month") return monthGrid(monthKey(cursor));
    return eachDayOfInterval({
      start: startOfWeek(cursor, WEEK_OPTS),
      end: endOfWeek(cursor, WEEK_OPTS),
    });
  }, [mode, cursor]);

  const tasksByDay = useMemo(() => {
    const map = new Map<string, { total: number; done: number; high: number }>();
    for (const task of data.tasks) {
      const row = map.get(task.date) ?? { total: 0, done: 0, high: 0 };
      row.total += 1;
      if (task.done) row.done += 1;
      if (task.priority === "high" && !task.done) row.high += 1;
      map.set(task.date, row);
    }
    return map;
  }, [data.tasks]);

  const minutesByDay = useMemo(() => {
    const map = new Map<string, number>();
    for (const session of data.sessions) {
      map.set(session.date, (map.get(session.date) ?? 0) + session.minutes);
    }
    return map;
  }, [data.sessions]);

  const selectedTasks = useMemo(
    () => data.tasks.filter((task) => task.date === selected).sort((a, b) => Number(a.done) - Number(b.done)),
    [data.tasks, selected],
  );
  const selectedSessions = useMemo(
    () => data.sessions.filter((session) => session.date === selected),
    [data.sessions, selected],
  );

  const heatForDay = (key: string) => {
    const row = tasksByDay.get(key);
    const minutes = minutesByDay.get(key) ?? 0;
    const score = (row?.done ?? 0) + minutes / 30;
    if (score === 0) return 0;
    if (score < 1) return 1;
    if (score < 3) return 2;
    if (score < 6) return 3;
    return 4;
  };

  const weekSeries = useMemo(() => {
    const range = mode === "week" ? { start: days[0], end: days[days.length - 1] } : weekRange(weekKey(cursor));
    return daySeries(
      data.tasks,
      data.sessions,
      Array.from({ length: 7 }, (_, i) => dateKey(new Date(range.start.getTime() + i * 86400000))),
    );
  }, [data, cursor, days, mode]);

  const rangeLabel =
    mode === "month"
      ? format(cursor, "MMMM yyyy")
      : `${format(days[0], "MMM d")} – ${format(days[days.length - 1], "MMM d, yyyy")}`;

  function navigate(direction: -1 | 1) {
    setCursor((current) =>
      mode === "month" ? addMonths(current, direction) : addWeeks(current, direction),
    );
  }

  const weekdayLabels = days.slice(0, 7).map((day) => format(day, "EEE"));

  return (
    <div className="space-y-5">
      <PageHeader
        title="Calendar"
        description="Every planned task and tracked session in one grid. Darker days mean more real progress."
        actions={
          <>
            <div className="flex items-center rounded-lg border border-border bg-card shadow-xs">
              <Button variant="ghost" size="icon-sm" onClick={() => navigate(-1)} aria-label="Previous">
                <ChevronLeft className="size-4" />
              </Button>
              <span className="min-w-[140px] px-2 text-center text-[13px] font-medium">{rangeLabel}</span>
              <Button variant="ghost" size="icon-sm" onClick={() => navigate(1)} aria-label="Next">
                <ChevronRight className="size-4" />
              </Button>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setCursor(new Date());
                setSelected(todayKey());
              }}
            >
              <CalendarDays className="size-3.5" /> Today
            </Button>
            <Button variant="accent" size="sm" onClick={() => openQuickAdd("task", { presetDate: selected })}>
              <Plus className="size-3.5" /> Add task
            </Button>
          </>
        }
      />

      <div className="grid gap-4 xl:grid-cols-12">
        <div className="xl:col-span-8">
          <Card>
            <CardHeader className="flex-row items-center justify-between pb-2">
              <Tabs value={mode} onValueChange={(value) => setMode(value as ViewMode)}>
                <TabsList>
                  <TabsTrigger value="month">
                    <Grid3x3 className="size-3.5" /> Month
                  </TabsTrigger>
                  <TabsTrigger value="week">
                    <ListTodo className="size-3.5" /> Week
                  </TabsTrigger>
                </TabsList>
              </Tabs>
              <div className="flex items-center gap-1.5 text-[10.5px] text-muted-foreground">
                <span>Less</span>
                {[0, 1, 2, 3, 4].map((level) => (
                  <span
                    key={level}
                    className={cn(
                      "size-2.5 rounded-[2px]",
                      level === 0 && "bg-secondary",
                      level === 1 && "bg-accent/25",
                      level === 2 && "bg-accent/45",
                      level === 3 && "bg-accent/70",
                      level === 4 && "bg-accent",
                    )}
                  />
                ))}
                <span>More</span>
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-7 gap-1 pb-1">
                {weekdayLabels.map((label) => (
                  <div
                    key={label}
                    className="pb-1 text-center text-[10.5px] font-semibold uppercase tracking-wide text-muted-foreground"
                  >
                    {label}
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-1">
                {days.map((day) => {
                  const key = dateKey(day);
                  const row = tasksByDay.get(key);
                  const minutes = minutesByDay.get(key) ?? 0;
                  const level = heatForDay(key);
                  const inMonth = mode === "week" || isSameMonth(day, cursor);
                  const isSelected = key === selected;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setSelected(key)}
                      className={cn(
                        "group relative flex min-h-[74px] flex-col items-start gap-1 rounded-lg border p-1.5 text-left transition-colors",
                        isSelected
                          ? "border-accent bg-accent-soft/50"
                          : "border-transparent hover:border-border hover:bg-secondary/50",
                        !inMonth && "opacity-40",
                        mode === "week" && "min-h-[132px]",
                      )}
                    >
                      <div className="flex w-full items-center justify-between">
                        <span
                          className={cn(
                            "grid size-5 place-items-center rounded-full text-[11.5px] font-medium tabular-nums",
                            isToday(day) && "bg-accent text-accent-foreground",
                          )}
                        >
                          {format(day, "d")}
                        </span>
                        {level > 0 && (
                          <span
                            className="size-1.5 rounded-full bg-accent"
                            style={{ opacity: 0.3 + level * 0.17 }}
                          />
                        )}
                      </div>
                      {row && row.total > 0 && (
                        <div className="space-y-0.5">
                          <p className="text-[10px] leading-tight text-muted-foreground">
                            {row.done}/{row.total} tasks
                          </p>
                          {row.high > 0 && (
                            <span className="inline-block rounded bg-destructive/12 px-1 text-[9px] font-medium text-destructive">
                              {row.high} high
                            </span>
                          )}
                        </div>
                      )}
                      {minutes > 0 && (
                        <p className="mt-auto inline-flex items-center gap-0.5 text-[9.5px] text-muted-foreground">
                          <Clock className="size-2.5" />
                          {formatMinutes(minutes)}
                        </p>
                      )}
                      {mode === "week" && (
                        <div className="mt-1 w-full space-y-0.5">
                          {data.tasks
                            .filter((task) => task.date === key)
                            .slice(0, 3)
                            .map((task) => (
                              <p
                                key={task.id}
                                className={cn(
                                  "truncate rounded px-1 py-0.5 text-[9.5px] leading-tight",
                                  task.done
                                    ? "bg-secondary text-muted-foreground line-through"
                                    : "bg-accent-soft text-accent",
                                )}
                              >
                                {task.title}
                              </p>
                            ))}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          <div className="mt-4">
            <ChartCard title="This week's activity" description="Minutes tracked per day">
              <div className="flex h-[104px] items-end gap-1.5">
                {weekSeries.map((point) => {
                  const max = Math.max(...weekSeries.map((p) => p.totalMinutes), 1);
                  return (
                    <div key={point.date} className="flex flex-1 flex-col items-center gap-1">
                      <div className="flex h-[74px] w-full items-end">
                        <div
                          className="w-full rounded-t bg-accent/75 transition-all"
                          style={{ height: `${Math.max(3, (point.totalMinutes / max) * 100)}%` }}
                          title={`${point.date}: ${point.totalMinutes} min`}
                        />
                      </div>
                      <span className="text-[9.5px] text-muted-foreground">{point.short}</span>
                    </div>
                  );
                })}
              </div>
            </ChartCard>
          </div>
        </div>

        <div className="space-y-4 xl:col-span-4">
          <Card>
            <CardHeader className="flex-row items-center justify-between pb-2">
              <div>
                <CardTitle className="text-[13.5px]">{format(parseKey(selected), "EEEE, MMM d")}</CardTitle>
                <p className="mt-0.5 text-[11.5px] text-muted-foreground">
                  {selectedTasks.length} tasks · {selectedSessions.length} sessions
                </p>
              </div>
              <Button variant="ghost" size="xs" onClick={() => setTaskDialog(true)}>
                <Plus className="size-3" />
              </Button>
            </CardHeader>
            <CardContent className="space-y-3">
              {selectedTasks.length === 0 ? (
                <p className="rounded-lg border border-dashed border-border/80 px-3 py-4 text-center text-[12px] text-muted-foreground">
                  Nothing planned for this day.
                </p>
              ) : (
                <div className="space-y-0.5">
                  {selectedTasks.map((task) => (
                    <TaskRow key={task.id} task={task} compact />
                  ))}
                </div>
              )}

              {selectedSessions.length > 0 && (
                <div className="space-y-1.5 border-t border-border/70 pt-2.5">
                  <p className="text-[10.5px] font-semibold uppercase tracking-wide text-muted-foreground">
                    Sessions
                  </p>
                  {selectedSessions.map((session) => (
                    <div key={session.id} className="flex items-center gap-1.5 text-[11.5px]">
                      <Timer className="size-3 shrink-0 text-muted-foreground" />
                      <span className="min-w-0 flex-1 truncate">{session.title}</span>
                      <span className="shrink-0 tabular-nums text-muted-foreground">
                        {formatMinutes(session.minutes)}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex gap-1.5 border-t border-border/70 pt-2.5">
                <Button variant="outline" size="xs" className="flex-1" onClick={() => openQuickAdd("task", { presetDate: selected })}>
                  <Plus className="size-3" /> Add task
                </Button>
                <Button variant="ghost" size="xs" asChild>
                  <Link href="/daily-tasks" onClick={() => useUIStore.getState().setDayAnchor(selected)}>
                    Open day
                  </Link>
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-[13.5px]">Month summary</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-[12px]">
              {(() => {
                const range = monthRange(monthKey(cursor));
                const monthTasks = data.tasks.filter(
                  (task) => task.date >= dateKey(range.start) && task.date <= dateKey(range.end),
                );
                const completed = monthTasks.filter((task) => task.done).length;
                const minutes = minutesInRange(data.sessions, range.start, range.end);
                const activeDays = new Set(monthTasks.filter((task) => task.done).map((task) => task.date)).size;
                return (
                  <>
                    <Row label="Tasks completed" value={`${completed}/${monthTasks.length}`} />
                    <Row label="Time tracked" value={formatMinutes(minutes)} />
                    <Row label="Active days" value={String(activeDays)} />
                    <Row
                      label="Avg per active day"
                      value={activeDays ? formatMinutes(Math.round(minutes / activeDays)) : "—"}
                    />
                  </>
                );
              })()}
            </CardContent>
          </Card>

          <Card className="bg-secondary/40">
            <CardContent className="px-4 py-3 text-[11.5px] leading-relaxed text-muted-foreground">
              Select any day to inspect it. Dots and shading come from real completed tasks and tracked
              minutes — nothing is simulated.
            </CardContent>
          </Card>
        </div>
      </div>

      <TaskDialog open={taskDialog} onOpenChange={setTaskDialog} defaults={{ date: selected }} />
      <span className="hidden">{endOfWeek(cursor, WEEK_OPTS).toISOString()}</span>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium tabular-nums">{value}</span>
    </div>
  );
}

export { Badge };
