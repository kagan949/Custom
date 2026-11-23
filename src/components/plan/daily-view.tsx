"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { format } from "date-fns";
import {
  ArrowRight,
  Battery,
  CheckCircle2,
  CircleDashed,
  Clock,
  Flame,
  Plus,
  Sparkles,
  Timer,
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
import { QuickTaskInput } from "@/components/dashboard/quick-task-input";
import { TaskDialog } from "@/components/forms/task-dialog";
import { useAnalyticsData, useSettings } from "@/hooks/use-data";
import { useUIStore } from "@/store/ui-store";
import { computeStreak, minutesInRange } from "@/lib/analytics";
import { computeGoalProgress, createTask } from "@/lib/repo";
import { dateKey, parseKey, shiftPeriod, todayKey } from "@/lib/dates";
import { formatMinutes, pct, cn } from "@/lib/utils";
import { toast } from "sonner";
import { addDays } from "date-fns";

export function DailyView() {
  const data = useAnalyticsData();
  const settings = useSettings();
  const anchor = useUIStore((s) => s.dayAnchor);
  const setAnchor = useUIStore((s) => s.setDayAnchor);
  const openQuickAdd = useUIStore((s) => s.openQuickAdd);
  const [taskDialog, setTaskDialog] = useState(false);

  const day = anchor || todayKey();
  const date = useMemo(() => parseKey(day), [day]);
  const isToday = day === todayKey();

  const dayTasks = useMemo(
    () => data.tasks.filter((task) => task.date === day),
    [data.tasks, day],
  );
  const open = dayTasks.filter((task) => !task.done);
  const done = dayTasks.filter((task) => task.done);

  const daySessions = useMemo(
    () => data.sessions.filter((session) => session.date === day),
    [data.sessions, day],
  );

  const minutes = minutesInRange(data.sessions, date, date);
  const plannedMinutes = dayTasks.reduce((sum, task) => sum + task.estimateMinutes, 0);
  const streak = computeStreak(data.tasks);
  const targetRate = pct(done.length, Math.max(dayTasks.length, settings.dailyTaskTarget));

  const relatedGoals = useMemo(() => {
    const ids = new Set(dayTasks.map((task) => task.goalId).filter(Boolean) as string[]);
    return data.goals.filter((goal) => ids.has(goal.id));
  }, [dayTasks, data.goals]);

  async function carryOver() {
    const pending = open;
    if (pending.length === 0) return;
    const tomorrow = dateKey(addDays(date, 1));
    for (const task of pending) {
      await createTask({
        title: task.title,
        notes: task.notes,
        date: tomorrow,
        goalId: task.goalId,
        categoryId: task.categoryId,
        priority: task.priority,
        estimateMinutes: task.estimateMinutes,
      });
    }
    const { deleteTask } = await import("@/lib/repo");
    for (const task of pending) await deleteTask(task.id);
    toast.success(`Moved ${pending.length} task${pending.length === 1 ? "" : "s"} to ${format(
      parseKey(tomorrow),
      "MMM d",
    )}`);
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title={isToday ? "Today's plan" : format(date, "EEEE, MMMM d")}
        description={
          dayTasks.length === 0
            ? "Nothing scheduled yet — capture tasks in priority order and start with the hardest one."
            : `${open.length} open · ${done.length} completed · ${formatMinutes(minutes)} tracked`
        }
        actions={
          <>
            <PeriodNav
              label={format(date, "EEE, MMM d")}
              sublabel={isToday ? "Today" : format(date, "yyyy")}
              onPrev={() => setAnchor(shiftPeriod("day", day, -1))}
              onNext={() => setAnchor(shiftPeriod("day", day, 1))}
              onToday={() => setAnchor(todayKey())}
              todayLabel="Today"
            />
            <Button variant="accent" size="sm" onClick={() => setTaskDialog(true)}>
              <Plus className="size-3.5" /> New task
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Completed"
          value={`${done.length}/${dayTasks.length}`}
          hint={`Daily target ${settings.dailyTaskTarget} tasks`}
          icon={CheckCircle2}
          accent="success"
        />
        <StatCard
          label="Time tracked"
          value={formatMinutes(minutes)}
          hint={`Goal ${formatMinutes(settings.dailyMinutesTarget)}`}
          icon={Timer}
          accent="info"
        />
        <StatCard
          label="Planned effort"
          value={formatMinutes(plannedMinutes)}
          hint={`${daySessions.length} sessions logged`}
          icon={Clock}
          accent="warning"
        />
        <StatCard
          label="Streak"
          value={`${streak.current}d`}
          hint={`Best run ${streak.best} days`}
          icon={Flame}
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-12">
        <div className="space-y-4 xl:col-span-8">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle>Capture</CardTitle>
            </CardHeader>
            <CardContent>
              <QuickTaskInput date={day} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-center justify-between pb-2">
              <div className="flex items-center gap-2">
                <CardTitle>Tasks</CardTitle>
                <Badge variant="outline">{dayTasks.length}</Badge>
              </div>
              {open.length > 0 && (
                <Button variant="outline" size="xs" onClick={carryOver}>
                  Carry over {open.length} →
                </Button>
              )}
            </CardHeader>
            <CardContent className="space-y-4">
              {dayTasks.length === 0 ? (
                <EmptyState
                  icon={CircleDashed}
                  title="No tasks for this day"
                  description="Add a few concrete actions. Aim for 3–6 — enough to matter, few enough to finish."
                  action={
                    <Button size="sm" variant="accent" onClick={() => setTaskDialog(true)}>
                      <Plus className="size-3.5" /> Add task
                    </Button>
                  }
                  className="py-8"
                />
              ) : (
                <>
                  <div>
                    <div className="mb-1 flex items-center gap-1.5 px-2">
                      <p className="text-[12px] font-semibold uppercase tracking-[0.07em] text-muted-foreground">
                        To do
                      </p>
                      <Badge variant="outline">{open.length}</Badge>
                    </div>
                    {open.length === 0 ? (
                      <p className="px-2 py-2 text-[12.5px] text-success">
                        Everything done for this day — excellent work. 🎉
                      </p>
                    ) : (
                      <div className="space-y-0.5">
                        {open
                          .slice()
                          .sort((a, b) => {
                            const order = { high: 0, medium: 1, low: 2 };
                            return order[a.priority] - order[b.priority];
                          })
                          .map((task) => (
                            <TaskRow key={task.id} task={task} />
                          ))}
                      </div>
                    )}
                  </div>

                  {done.length > 0 && (
                    <div>
                      <div className="mb-1 flex items-center gap-1.5 px-2">
                        <p className="text-[12px] font-semibold uppercase tracking-[0.07em] text-muted-foreground">
                          Completed
                        </p>
                        <Badge variant="success">{done.length}</Badge>
                      </div>
                      <div className="space-y-0.5">
                        {done.map((task) => (
                          <TaskRow key={task.id} task={task} />
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-center justify-between pb-2">
              <div>
                <CardTitle>Sessions</CardTitle>
                <p className="mt-1 text-[12.5px] text-muted-foreground">
                  Timer runs recorded on {format(date, "MMM d")}
                </p>
              </div>
              <Button variant="outline" size="xs" asChild>
                <Link href="/focus">
                  <Timer className="size-3" /> Timer
                </Link>
              </Button>
            </CardHeader>
            <CardContent>
              {daySessions.length === 0 ? (
                <p className="rounded-lg border border-dashed border-border/80 px-3 py-4 text-center text-[12px] text-muted-foreground">
                  No sessions logged for this day.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {daySessions.map((session) => (
                    <div
                      key={session.id}
                      className="flex items-center gap-2.5 rounded-lg border border-border/70 px-2.5 py-2"
                    >
                      <span className="grid size-6 shrink-0 place-items-center rounded-md bg-secondary text-muted-foreground">
                        <Timer className="size-3" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[12.5px] font-medium">{session.title}</p>
                        <p className="text-[11px] text-muted-foreground">
                          {session.kind} · {formatMinutes(session.minutes)}
                          {session.result ? ` · ${session.result}` : ""}
                        </p>
                      </div>
                      <Badge variant="outline">{session.preset ?? "custom"}</Badge>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-4 xl:col-span-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle>Day score</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center gap-3.5">
                <ProgressRing value={targetRate} size={78} strokeWidth={7}>
                  <div className="text-center">
                    <p className="numeric text-[16px] font-semibold leading-none">{targetRate}%</p>
                    <p className="text-[9px] uppercase tracking-wide text-muted-foreground">target</p>
                  </div>
                </ProgressRing>
                <div className="space-y-1.5 text-[12px] text-muted-foreground">
                  <p className="flex items-center gap-1.5">
                    <CheckCircle2 className="size-3 text-success" />
                    {done.length} done of {dayTasks.length}
                  </p>
                  <p className="flex items-center gap-1.5">
                    <Battery className="size-3 text-info" />
                    {formatMinutes(minutes)} of {formatMinutes(settings.dailyMinutesTarget)}
                  </p>
                  <p className="flex items-center gap-1.5">
                    <Sparkles className="size-3 text-warning" />
                    {streak.current} day streak
                  </p>
                </div>
              </div>

              <div className="space-y-2 border-t border-border/70 pt-3">
                <div>
                  <div className="mb-1 flex justify-between text-[11.5px]">
                    <span className="text-muted-foreground">Task target</span>
                    <span className="tabular-nums">
                      {done.length}/{settings.dailyTaskTarget}
                    </span>
                  </div>
                  <Progress value={pct(done.length, settings.dailyTaskTarget)} className="h-1" />
                </div>
                <div>
                  <div className="mb-1 flex justify-between text-[11.5px]">
                    <span className="text-muted-foreground">Time target</span>
                    <span className="tabular-nums">
                      {minutes}/{settings.dailyMinutesTarget} min
                    </span>
                  </div>
                  <Progress value={pct(minutes, settings.dailyMinutesTarget)} className="h-1" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-center justify-between pb-2">
              <CardTitle className="text-[13.5px]">Linked goals</CardTitle>
              <Button variant="ghost" size="xs" onClick={() => openQuickAdd("goal")}>
                <Plus className="size-3" /> Goal
              </Button>
            </CardHeader>
            <CardContent>
              {relatedGoals.length === 0 ? (
                <p className="text-[12px] text-muted-foreground">
                  No goal linked to today&apos;s tasks. Linking moves goal progress automatically.
                </p>
              ) : (
                <div className="space-y-2">
                  {relatedGoals.map((goal) => {
                    const progress = computeGoalProgress(goal, data.tasks).progress;
                    return (
                      <div key={goal.id}>
                        <div className="flex items-baseline justify-between gap-2">
                          <p className="min-w-0 flex-1 truncate text-[12px] font-medium">{goal.title}</p>
                          <span className="numeric text-[11px] text-muted-foreground">{progress}%</span>
                        </div>
                        <Progress value={progress} className="mt-1 h-1" />
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="bg-secondary/40">
            <CardContent className="space-y-1.5 px-4 py-3.5">
              <p className="flex items-center gap-1.5 text-[12px] font-medium">
                <Sparkles className="size-3.5 text-accent" /> End of day ritual
              </p>
              <p className="text-[11.5px] leading-relaxed text-muted-foreground">
                Review what moved forward, then write three lines in the journal. It takes a minute and
                makes tomorrow obvious.
              </p>
              <Button variant="outline" size="xs" asChild className="mt-1">
                <Link href="/journal">
                  Open journal <ArrowRight className="size-3" />
                </Link>
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>

      <TaskDialog open={taskDialog} onOpenChange={setTaskDialog} defaults={{ date: day }} />
      <span className={cn("hidden")}>{format(date, "yyyy-MM-dd")}</span>
    </div>
  );
}
