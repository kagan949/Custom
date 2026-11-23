"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BookOpen,
  Coffee,
  Flame,
  GraduationCap,
  History,
  Pause,
  Play,
  Plus,
  RotateCcw,
  SkipForward,
  Square,
  Timer as TimerIcon,
  Trash2,
  Zap,
} from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { useConfirm } from "@/components/shared/confirm-dialog";
import { useBooks, useCategories, useSessions, useTopics } from "@/hooks/use-data";
import {
  POMODORO_PRESETS,
  useTimerStore,
  type PresetKey,
} from "@/store/timer-store";
import { createSession, deleteSession } from "@/lib/repo";
import { daySeries, heatmap } from "@/lib/analytics";
import { dateKey, lastNDays, todayKey } from "@/lib/dates";
import type { SessionKind } from "@/lib/types";
import { formatMinutes, formatSeconds, cn } from "@/lib/utils";
import { ActivityHeatmap } from "@/components/charts/heatmap";

const MODES: { value: SessionKind; label: string; icon: typeof TimerIcon; hint: string }[] = [
  { value: "focus", label: "Focus", icon: Zap, hint: "Deep work in pomodoro intervals" },
  { value: "reading", label: "Reading", icon: BookOpen, hint: "30-minute reading block" },
  { value: "learning", label: "Learning", icon: GraduationCap, hint: "45-minute study block" },
  { value: "custom", label: "Custom", icon: TimerIcon, hint: "Any duration you choose" },
  { value: "stopwatch", label: "Stopwatch", icon: History, hint: "Count up, log when ready" },
];

export function FocusView() {
  const sessions = useSessions();
  const categories = useCategories();
  const books = useBooks();
  const topics = useTopics();
  const { confirm, dialog } = useConfirm();

  const timer = useTimerStore();
  const [result, setResult] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const phaseStarted = useRef<number>(Date.now());

  const totalSeconds = useMemo(() => {
    if (timer.mode === "stopwatch") return 0;
    if (timer.phase === "break") {
      const preset = POMODORO_PRESETS[timer.preset as PresetKey];
      return (preset?.break ?? 5) * 60;
    }
    if (timer.mode === "focus" && POMODORO_PRESETS[timer.preset as PresetKey]) {
      return POMODORO_PRESETS[timer.preset as PresetKey].work * 60;
    }
    if (timer.mode === "reading") return 30 * 60;
    if (timer.mode === "learning") return 45 * 60;
    return timer.customMinutes * 60;
  }, [timer.mode, timer.phase, timer.preset, timer.customMinutes]);

  const progress =
    timer.mode === "stopwatch" || totalSeconds === 0
      ? 0
      : ((totalSeconds - timer.remaining) / totalSeconds) * 100;

  const persistSession = useCallback(
    async (minutes: number, kind: SessionKind) => {
      if (minutes < 1) return;
      setSaving(true);
      try {
        await createSession({
          kind,
          title:
            timer.title.trim() ||
            (kind === "reading"
              ? "Reading session"
              : kind === "learning"
                ? "Learning session"
                : "Focus session"),
          minutes,
          categoryId: timer.categoryId,
          bookId: timer.bookId,
          topicId: timer.topicId,
          preset: timer.mode === "focus" ? timer.preset : timer.mode,
          result,
          notes,
          date: todayKey(),
          startedAt: new Date(phaseStarted.current).toISOString(),
          endedAt: new Date().toISOString(),
        });
        toast.success("Session saved", {
          description: `${formatMinutes(minutes)} of ${kind} logged for today.`,
        });
        setResult("");
        setNotes("");
      } finally {
        setSaving(false);
      }
    },
    [timer.title, timer.categoryId, timer.bookId, timer.topicId, timer.mode, timer.preset, result, notes],
  );

  /* --------------- re-sync the dial with the persisted setup --------------- */
  useEffect(() => {
    const state = useTimerStore.getState();
    if (state.status === "idle") state.setMode(state.mode);
  }, []);

  /* ------------------------------- ticking ------------------------------- */
  useEffect(() => {
    if (timer.status !== "running") return;
    const interval = setInterval(() => timer.tick(), 500);
    return () => clearInterval(interval);
  }, [timer.status, timer.tick, timer]);

  /* --------------------------- phase completion -------------------------- */
  useEffect(() => {
    if (timer.status !== "running") return;
    if (timer.mode === "stopwatch") return;
    if (timer.remaining > 0) return;
    const completed = timer.completePhase();
    if (!completed) {
      toast("Break finished — ready for the next round.", { icon: "☕" });
      return;
    }
    playChime(timer.soundEnabled);
    void persistSession(completed.minutes, completed.kind);
    toast.success("Interval complete", {
      description: `${completed.minutes} minutes logged. Time for a ${
        POMODORO_PRESETS[timer.preset as PresetKey]?.break ?? 5
      }-minute break.`,
    });
    if (timer.autoStartBreak) {
      setTimeout(() => useTimerStore.getState().start(), 400);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timer.remaining, timer.status, timer.mode]);

  useEffect(() => {
    phaseStarted.current = Date.now();
  }, [timer.phase, timer.status]);

  const todaySessions = sessions.filter((session) => session.date === todayKey());
  const todayMinutes = todaySessions.reduce((sum, session) => sum + session.minutes, 0);
  const totalMinutes = sessions.reduce((sum, session) => sum + session.minutes, 0);
  const readingMinutes = sessions.filter((s) => s.kind === "reading").reduce((sum, s) => sum + s.minutes, 0);
  const learningMinutes = sessions.filter((s) => s.kind === "learning").reduce((sum, s) => sum + s.minutes, 0);

  const weekSeries = useMemo(
    () => daySeries([], sessions, lastNDays(14).slice(-7)),
    [sessions],
  );
  const heat = useMemo(() => heatmap([], sessions, 140), [sessions]);

  async function handleStopStopwatch() {
    const elapsedSeconds = timer.elapsed;
    if (elapsedSeconds < 30) {
      toast.error("Stopwatch needs at least 30 seconds to log a session.");
      return;
    }
    await persistSession(Math.round(elapsedSeconds / 60), timer.mode);
    timer.reset();
    phaseStarted.current = Date.now();
  }

  async function handleManualSave() {
    const minutes = timer.mode === "stopwatch" ? Math.round(timer.elapsed / 60) : timer.customMinutes;
    if (minutes < 1) {
      toast.error("Enter at least one minute to log a session.");
      return;
    }
    await persistSession(minutes, timer.mode);
  }

  const recent = useMemo(
    () => [...sessions].sort((a, b) => b.startedAt.localeCompare(a.startedAt)).slice(0, 12),
    [sessions],
  );

  return (
    <div className="space-y-5">
      <PageHeader
        title="Focus timer"
        description="Real Pomodoro cycles, reading and learning blocks. Every completed interval is stored with its topic and outcome."
        actions={
          <div className="flex items-center gap-2 text-[12px] text-muted-foreground">
            <Switch
              checked={timer.soundEnabled}
              onCheckedChange={timer.setSoundEnabled}
              aria-label="Sound"
            />
            Chime
          </div>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Today"
          value={formatMinutes(todayMinutes)}
          hint={`${todaySessions.length} sessions`}
          icon={Flame}
          accent="accent"
        />
        <StatCard
          label="This week"
          value={formatMinutes(weekSeries.reduce((sum, point) => sum + point.totalMinutes, 0))}
          hint="All session types"
          icon={TimerIcon}
          accent="info"
        />
        <StatCard
          label="Reading time"
          value={formatMinutes(readingMinutes)}
          hint="All time"
          icon={BookOpen}
          accent="warning"
        />
        <StatCard
          label="Learning time"
          value={formatMinutes(learningMinutes)}
          hint={`${formatMinutes(totalMinutes)} total tracked`}
          icon={GraduationCap}
          accent="success"
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-12">
        <div className="xl:col-span-7">
          <Card className="overflow-hidden">
            <CardContent className="px-4 pb-5 pt-4 sm:px-6">
              <Tabs
                value={timer.mode}
                onValueChange={(value) => {
                  timer.setMode(value as SessionKind);
                  setResult("");
                }}
              >
                <TabsList className="grid w-full grid-cols-5">
                  {MODES.map((mode) => {
                    const Icon = mode.icon;
                    return (
                      <TabsTrigger key={mode.value} value={mode.value} className="gap-1 px-1 text-[12px]">
                        <Icon className="size-3.5" />
                        <span className="hidden sm:inline">{mode.label}</span>
                      </TabsTrigger>
                    );
                  })}
                </TabsList>
              </Tabs>

              <p className="mt-2 text-center text-[11.5px] text-muted-foreground">
                {MODES.find((mode) => mode.value === timer.mode)?.hint}
              </p>

              {/* dial */}
              <div className="relative mx-auto mt-4 grid place-items-center">
                <TimerDial
                  progress={progress}
                  running={timer.status === "running"}
                  phase={timer.phase}
                  mode={timer.mode}
                >
                  <p className="numeric text-[42px] font-semibold leading-none tracking-[-0.04em] sm:text-[52px]">
                    {timer.mode === "stopwatch" ? formatSeconds(timer.elapsed) : formatSeconds(timer.remaining)}
                  </p>
                  <div className="mt-1.5 flex items-center gap-1.5">
                    <Badge variant={timer.phase === "break" ? "info" : "accent"}>
                      {timer.mode === "stopwatch"
                        ? "Stopwatch"
                        : timer.phase === "work"
                          ? `${timer.preset} focus`
                          : "Break"}
                    </Badge>
                    {timer.completedPomodoros > 0 && (
                      <Badge variant="outline">
                        {timer.completedPomodoros} round{timer.completedPomodoros === 1 ? "" : "s"}
                      </Badge>
                    )}
                  </div>
                  <p className="mt-2 max-w-[180px] truncate text-[11.5px] text-muted-foreground">
                    {timer.title || "Untitled session"}
                  </p>
                </TimerDial>
              </div>

              {timer.mode !== "stopwatch" && (
                <Progress value={progress} className="mx-auto mt-4 h-1 max-w-[320px]" />
              )}

              {/* controls */}
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                {timer.status === "running" ? (
                  <Button size="lg" variant="outline" onClick={timer.pause} className="min-w-[132px]">
                    <Pause className="size-4" /> Pause
                  </Button>
                ) : timer.status === "paused" ? (
                  <Button size="lg" variant="accent" onClick={timer.resume} className="min-w-[132px]">
                    <Play className="size-4" /> Resume
                  </Button>
                ) : (
                  <Button
                    size="lg"
                    variant="accent"
                    onClick={() => {
                      timer.start();
                      phaseStarted.current = Date.now();
                    }}
                    className="min-w-[132px]"
                  >
                    <Play className="size-4" /> {timer.mode === "stopwatch" ? "Start" : "Start interval"}
                  </Button>
                )}

                {timer.mode === "stopwatch" && timer.status !== "idle" && (
                  <Button size="lg" variant="default" onClick={handleStopStopwatch}>
                    <Square className="size-3.5" /> Stop &amp; log
                  </Button>
                )}

                <Button size="icon" variant="outline" onClick={timer.reset} aria-label="Reset timer">
                  <RotateCcw className="size-4" />
                </Button>

                {timer.mode !== "stopwatch" && (
                  <Button
                    size="icon"
                    variant="outline"
                    onClick={() => {
                      void handleManualSave();
                    }}
                    aria-label="Log current interval manually"
                    title="Log this interval now"
                  >
                    <Plus className="size-4" />
                  </Button>
                )}

                {timer.mode !== "stopwatch" && (
                  <Button size="icon" variant="ghost" onClick={timer.skipPhase} aria-label="Skip phase">
                    <SkipForward className="size-4" />
                  </Button>
                )}
              </div>

              {/* presets */}
              <div className="mt-5 grid gap-2 sm:grid-cols-3">
                {(Object.keys(POMODORO_PRESETS) as PresetKey[]).map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      timer.setPreset(preset);
                      timer.setMode(timer.mode === "stopwatch" ? "focus" : timer.mode);
                    }}
                    className={cn(
                      "rounded-lg border px-3 py-2 text-left transition-colors",
                      timer.preset === preset && timer.mode === "focus"
                        ? "border-accent bg-accent-soft/50"
                        : "border-border hover:bg-secondary/60",
                    )}
                  >
                    <p className="text-[12.5px] font-medium">
                      {POMODORO_PRESETS[preset].work}/{POMODORO_PRESETS[preset].break}
                    </p>
                    <p className="text-[10.5px] text-muted-foreground">
                      {POMODORO_PRESETS[preset].label}
                    </p>
                  </button>
                ))}
              </div>

              {timer.mode === "custom" && (
                <div className="mt-3 flex items-center gap-2 rounded-lg border border-border p-2.5">
                  <Label className="shrink-0 text-[12px]">Minutes</Label>
                  <Input
                    type="number"
                    min={1}
                    max={600}
                    value={timer.customMinutes}
                    onChange={(event) => timer.setCustomMinutes(Number(event.target.value))}
                    className="h-8 w-20"
                  />
                  <p className="text-[11.5px] text-muted-foreground">
                    Any length from 1 to 600 minutes
                  </p>
                </div>
              )}

              <div className="mt-3 flex items-center justify-between rounded-lg bg-secondary/40 px-3 py-2">
                <p className="text-[11.5px] text-muted-foreground">Auto-start breaks</p>
                <Switch
                  checked={timer.autoStartBreak}
                  onCheckedChange={timer.setAutoStartBreak}
                  aria-label="Auto-start breaks"
                />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* session details */}
        <div className="space-y-4 xl:col-span-5">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle>Session details</CardTitle>
              <p className="text-[12px] text-muted-foreground">
                Attach context now — it is saved with every completed interval.
              </p>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="session-title" className="text-[12px]">
                  Topic / label
                </Label>
                <Input
                  id="session-title"
                  value={timer.title}
                  onChange={(event) => timer.setTitle(event.target.value)}
                  placeholder="e.g. Chapter 4 — systems thinking"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1.5">
                  <Label className="text-[12px]">Category</Label>
                  <Select
                    value={timer.categoryId ?? "none"}
                    onValueChange={(value) => timer.setCategoryId(value === "none" ? null : value)}
                  >
                    <SelectTrigger size="sm">
                      <SelectValue placeholder="None" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">None</SelectItem>
                      {categories.map((category) => (
                        <SelectItem key={category.id} value={category.id}>
                          <span className="flex items-center gap-2">
                            <span
                              className="size-2 rounded-full"
                              style={{ backgroundColor: category.color }}
                            />
                            {category.name}
                          </span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {timer.mode === "reading" ? (
                  <div className="space-y-1.5">
                    <Label className="text-[12px]">Book</Label>
                    <Select
                      value={timer.bookId ?? "none"}
                      onValueChange={(value) => timer.setBookId(value === "none" ? null : value)}
                    >
                      <SelectTrigger size="sm">
                        <SelectValue placeholder="None" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">None</SelectItem>
                        {books.map((book) => (
                          <SelectItem key={book.id} value={book.id}>
                            {book.title}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    <Label className="text-[12px]">Learning topic</Label>
                    <Select
                      value={timer.topicId ?? "none"}
                      onValueChange={(value) => timer.setTopicId(value === "none" ? null : value)}
                    >
                      <SelectTrigger size="sm">
                        <SelectValue placeholder="None" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">None</SelectItem>
                        {topics.map((topic) => (
                          <SelectItem key={topic.id} value={topic.id}>
                            {topic.title}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="session-result" className="text-[12px]">
                  Result
                </Label>
                <Input
                  id="session-result"
                  value={result}
                  onChange={(event) => setResult(event.target.value)}
                  placeholder="What did you complete?"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="session-notes" className="text-[12px]">
                  Notes
                </Label>
                <Textarea
                  id="session-notes"
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  rows={2}
                  placeholder="Insights, blockers, next step…"
                />
              </div>

              <Button
                variant="outline"
                className="w-full"
                onClick={handleManualSave}
                disabled={saving}
              >
                <Plus className="size-3.5" />
                Log session manually ({timer.mode === "stopwatch" ? Math.round(timer.elapsed / 60) : timer.customMinutes} min)
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-[13.5px]">Focus consistency</CardTitle>
            </CardHeader>
            <CardContent>
              {sessions.length === 0 ? (
                <p className="rounded-lg border border-dashed border-border/80 px-3 py-4 text-center text-[12px] text-muted-foreground">
                  Run your first interval to start the map.
                </p>
              ) : (
                <ActivityHeatmap cells={heat} cellSize={11} showMonthLabels={false} />
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <Card>
        <CardHeader className="flex-row items-center justify-between pb-2">
          <div>
            <CardTitle>Session history</CardTitle>
            <p className="mt-1 text-[12.5px] text-muted-foreground">
              {sessions.length} sessions · {formatMinutes(totalMinutes)} total
            </p>
          </div>
        </CardHeader>
        <CardContent>
          {sessions.length === 0 ? (
            <EmptyState
              icon={TimerIcon}
              title="No sessions yet"
              description="Completed intervals and manual logs appear here with their date, duration, topic and result."
              className="py-10"
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-[12.5px]">
                <thead>
                  <tr className="border-b border-border text-left text-[11px] uppercase tracking-wide text-muted-foreground">
                    <th className="pb-1.5 font-medium">Date</th>
                    <th className="pb-1.5 font-medium">Topic</th>
                    <th className="pb-1.5 font-medium">Type</th>
                    <th className="pb-1.5 text-right font-medium">Duration</th>
                    <th className="pb-1.5 pl-3 font-medium">Result</th>
                    <th className="pb-1.5" />
                  </tr>
                </thead>
                <tbody>
                  {recent.map((session) => (
                    <tr key={session.id} className="group border-b border-border/50 last:border-0">
                      <td className="whitespace-nowrap py-2 text-muted-foreground">
                        {format(new Date(session.startedAt), "MMM d, HH:mm")}
                      </td>
                      <td className="max-w-[220px] truncate py-2 font-medium">{session.title}</td>
                      <td className="py-2">
                        <Badge variant="outline" className="capitalize">
                          {session.kind}
                        </Badge>
                      </td>
                      <td className="py-2 text-right tabular-nums">{formatMinutes(session.minutes)}</td>
                      <td className="max-w-[200px] truncate py-2 pl-3 text-muted-foreground">
                        {session.result || "—"}
                      </td>
                      <td className="py-2 pl-2 text-right">
                        <Button
                          variant="ghost"
                          size="icon-xs"
                          className="opacity-0 transition-opacity group-hover:opacity-100"
                          aria-label="Delete session"
                          onClick={() =>
                            confirm({
                              title: "Delete this session?",
                              description: "The tracked minutes will be removed from your analytics.",
                              confirmLabel: "Delete session",
                              onConfirm: async () => {
                                await deleteSession(session.id);
                                toast.success("Session deleted");
                              },
                            })
                          }
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {dialog}
      <span className="hidden">{dateKey(new Date())}</span>
    </div>
  );
}

/* --------------------------------- dial ---------------------------------- */

function TimerDial({
  progress,
  running,
  phase,
  mode,
  children,
}: {
  progress: number;
  running: boolean;
  phase: "work" | "break";
  mode: SessionKind;
  children: React.ReactNode;
}) {
  const size = 236;
  const stroke = 10;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (Math.min(100, Math.max(0, progress)) / 100) * circumference;

  return (
    <div className="relative grid place-items-center" style={{ width: size, height: size }}>
      <div
        className={cn(
          "absolute inset-3 rounded-full blur-2xl transition-opacity duration-700",
          phase === "break" ? "bg-info/15" : "bg-accent/15",
          running ? "opacity-100" : "opacity-50",
        )}
      />
      <svg width={size} height={size} className="absolute -rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={stroke}
          className="stroke-secondary"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          className={cn(
            "transition-[stroke-dashoffset] duration-500 ease-linear",
            mode === "stopwatch"
              ? "stroke-accent/40"
              : phase === "break"
                ? "stroke-info"
                : "stroke-accent",
          )}
          strokeDasharray={circumference}
          strokeDashoffset={hasStarted(mode, progress) ? offset : circumference}
        />
      </svg>
      <div className="relative z-10 flex flex-col items-center px-6 text-center">{children}</div>
    </div>
  );
}

function hasStarted(mode: SessionKind, progress: number) {
  if (mode === "stopwatch") return progress > 0;
  return progress > 0;
}

/* --------------------------------- audio --------------------------------- */

function playChime(enabled: boolean) {
  if (!enabled || typeof window === "undefined") return;
  try {
    const AudioContextCtor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextCtor) return;
    const ctx = new AudioContextCtor();
    const now = ctx.currentTime;
    [880, 1174.7].forEach((frequency, index) => {
      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();
      oscillator.type = "sine";
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(0.0001, now + index * 0.18);
      gain.gain.exponentialRampToValueAtTime(0.14, now + index * 0.18 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + index * 0.18 + 0.5);
      oscillator.connect(gain).connect(ctx.destination);
      oscillator.start(now + index * 0.18);
      oscillator.stop(now + index * 0.18 + 0.55);
    });
    setTimeout(() => void ctx.close(), 1400);
  } catch {
    /* audio unavailable */
  }
}

export { Coffee };
