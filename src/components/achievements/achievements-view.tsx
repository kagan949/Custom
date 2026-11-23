"use client";

import { useEffect, useMemo, useState } from "react";
import { format } from "date-fns";
import {
  Award,
  CheckCircle2,
  CircleDashed,
  Flame,
  Plus,
  Sparkles,
  Target,
  Trash2,
  Trophy,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Input, Textarea } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { useConfirm } from "@/components/shared/confirm-dialog";
import { FieldRow, FormGrid } from "@/components/forms/form-field";
import {
  createAchievement,
  deleteAchievement,
  evaluateAchievements,
  markAchievementEarned,
  ruleValue,
  updateAchievement,
  RULE_LABELS,
  type AchievementStats,
} from "@/lib/repo";
import { useAchievements } from "@/hooks/use-data";
import { achievementSchema, type AchievementFormValues } from "@/lib/validation";
import { computeAchievementStats } from "@/lib/repo";
import type { Achievement } from "@/lib/types";
import { pct, cn } from "@/lib/utils";

const RULE_ICONS: Record<"tasks" | "sessions_minutes" | "books" | "learning_hours" | "goals" | "streak", typeof Target> = {
  tasks: CheckCircle2,
  sessions_minutes: Flame,
  books: Trophy,
  learning_hours: Sparkles,
  goals: Target,
  streak: Zap,
};

export function AchievementsView() {
  const achievements = useAchievements();
  const { confirm, dialog } = useConfirm();
  const [stats, setStats] = useState<AchievementStats | null>(null);
  const [filter, setFilter] = useState<"all" | "earned" | "locked" | "manual">("all");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Achievement | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const computed = await computeAchievementStats();
      const earnedNow = await evaluateAchievements(computed);
      if (earnedNow.length > 0) {
        earnedNow.forEach((achievement) =>
          toast.success("Achievement unlocked", { description: achievement.title }),
        );
      }
      if (!cancelled) setStats(computed);
    })();
    return () => {
      cancelled = true;
    };
    // recompute only when the achievement set changes, not on every render
  }, [achievements.length]);

  const earned = achievements.filter((achievement) => achievement.earnedAt);
  const locked = achievements.filter((achievement) => achievement.rule && !achievement.earnedAt);
  const manual = achievements.filter((achievement) => !achievement.rule);

  const filtered = useMemo(() => {
    const list =
      filter === "earned"
        ? earned
        : filter === "locked"
          ? locked
          : filter === "manual"
            ? manual
            : achievements;
    return [...list].sort((a, b) => {
      if (a.earnedAt && b.earnedAt) return b.earnedAt.localeCompare(a.earnedAt);
      if (a.earnedAt) return -1;
      if (b.earnedAt) return 1;
      return a.createdAt.localeCompare(b.createdAt);
    });
  }, [achievements, filter, earned, locked, manual]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Achievements"
        description="Milestones you define yourself, plus automatic badges that unlock when your real activity crosses a threshold."
        actions={
          <Button
            variant="accent"
            size="sm"
            onClick={() => {
              setEditing(null);
              setDialogOpen(true);
            }}
          >
            <Plus className="size-3.5" /> New achievement
          </Button>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Unlocked"
          value={earned.length}
          hint={`of ${achievements.length} total`}
          icon={Award}
          accent="warning"
        />
        <StatCard
          label="In progress"
          value={locked.length}
          hint="Automatic thresholds"
          icon={CircleDashed}
          accent="info"
        />
        <StatCard label="Tasks completed" value={stats?.tasksDone ?? 0} icon={CheckCircle2} />
        <StatCard
          label="Best streak"
          value={`${stats?.bestStreak ?? 0}d`}
          hint={`${Math.round((stats?.focusMinutes ?? 0) / 60)}h focused`}
          icon={Flame}
          accent="success"
        />
      </div>

      <Tabs value={filter} onValueChange={(value) => setFilter(value as typeof filter)}>
        <TabsList>
          <TabsTrigger value="all">All ({achievements.length})</TabsTrigger>
          <TabsTrigger value="earned">Earned ({earned.length})</TabsTrigger>
          <TabsTrigger value="locked">In progress ({locked.length})</TabsTrigger>
          <TabsTrigger value="manual">Manual ({manual.length})</TabsTrigger>
        </TabsList>
      </Tabs>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Trophy}
          title={achievements.length === 0 ? "No achievements yet" : "Nothing in this filter"}
          description={
            achievements.length === 0
              ? "Create a badge for something you want to celebrate, or add an automatic one that unlocks at a threshold."
              : "Try another tab — earned badges and in-progress badges live in separate lists."
          }
          action={
            achievements.length === 0 ? (
              <Button
                variant="accent"
                size="sm"
                onClick={() => {
                  setEditing(null);
                  setDialogOpen(true);
                }}
              >
                <Plus className="size-3.5" /> Create achievement
              </Button>
            ) : (
              <Button variant="outline" size="sm" onClick={() => setFilter("all")}>
                Show all
              </Button>
            )
          }
          className="py-14"
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((achievement) => {
            const rule = achievement.rule;
            const current = rule && stats ? ruleValue(rule, stats) : 0;
            const target = rule?.threshold ?? 0;
            const progress = achievement.earnedAt ? 100 : pct(current, target);
            const Icon = rule ? RULE_ICONS[rule.type] : Award;

            return (
              <Card
                key={achievement.id}
                className={cn(
                  "group relative overflow-hidden p-4",
                  achievement.earnedAt && "border-warning/40 bg-warning/[0.045]",
                )}
              >
                {achievement.earnedAt && (
                  <div className="pointer-events-none absolute -right-6 -top-6 size-20 rounded-full bg-warning/10 blur-xl" />
                )}
                <div className="flex items-start justify-between gap-2">
                  <div
                    className={cn(
                      "grid size-10 place-items-center rounded-xl",
                      achievement.earnedAt
                        ? "bg-warning/15 text-warning"
                        : "bg-secondary text-muted-foreground",
                    )}
                  >
                    <Icon className="size-[18px]" strokeWidth={1.9} />
                  </div>
                  <div className="flex items-center gap-1">
                    {achievement.earnedAt ? (
                      <Badge variant="warning">
                        <CheckCircle2 className="size-2.5" /> Earned
                      </Badge>
                    ) : rule ? (
                      <Badge variant="outline">Automatic</Badge>
                    ) : (
                      <Badge variant="secondary">Manual</Badge>
                    )}
                  </div>
                </div>

                <p className="mt-2.5 text-[13.5px] font-semibold leading-snug">{achievement.title}</p>
                {achievement.description && (
                  <p className="mt-0.5 line-clamp-2 text-[11.5px] leading-relaxed text-muted-foreground">
                    {achievement.description}
                  </p>
                )}

                {rule && (
                  <div className="mt-2.5">
                    <div className="flex items-baseline justify-between text-[10.5px] text-muted-foreground">
                      <span>{RULE_LABELS[rule.type]}</span>
                      <span className="tabular-nums">
                        {Math.min(current, target)} / {target}
                      </span>
                    </div>
                    <Progress
                      value={progress}
                      className="mt-1 h-1"
                      indicatorClassName={achievement.earnedAt ? "bg-warning" : undefined}
                    />
                  </div>
                )}

                <div className="mt-2.5 flex items-center justify-between border-t border-border/60 pt-2">
                  <span className="text-[10.5px] text-muted-foreground">
                    {achievement.earnedAt
                      ? format(new Date(achievement.earnedAt), "MMM d, yyyy")
                      : "Not unlocked yet"}
                  </span>
                  <div className="flex items-center gap-0.5 opacity-60 transition-opacity group-hover:opacity-100">
                    {!rule && (
                      <Button
                        variant="ghost"
                        size="icon-xs"
                        aria-label={achievement.earnedAt ? "Mark as locked" : "Mark as earned"}
                        onClick={async () => {
                          await markAchievementEarned(achievement.id, !achievement.earnedAt);
                          toast.success(
                            achievement.earnedAt ? "Marked as locked" : "Achievement unlocked",
                          );
                        }}
                      >
                        <CheckCircle2 className="size-3.5" />
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      aria-label="Edit achievement"
                      onClick={() => {
                        setEditing(achievement);
                        setDialogOpen(true);
                      }}
                    >
                      <Sparkles className="size-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      className="text-muted-foreground hover:text-destructive"
                      aria-label="Delete achievement"
                      onClick={() =>
                        confirm({
                          title: `Delete “${achievement.title}”?`,
                          description: "This badge will be removed from your collection.",
                          confirmLabel: "Delete",
                          onConfirm: async () => {
                            await deleteAchievement(achievement.id);
                            toast.success("Achievement deleted");
                          },
                        })
                      }
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Card className="bg-secondary/40">
        <CardContent className="flex flex-col gap-2 px-4 py-3 text-[11.5px] leading-relaxed text-muted-foreground sm:flex-row sm:items-center">
          <Sparkles className="size-4 shrink-0 text-accent" />
          <p>
            Automatic achievements are evaluated after every completed task, saved session and finished
            book — you cannot fake them, they follow your real progress.
          </p>
        </CardContent>
      </Card>

      <AchievementDialog open={dialogOpen} onOpenChange={setDialogOpen} achievement={editing} />
      {dialog}
    </div>
  );
}

function AchievementDialog({
  open,
  onOpenChange,
  achievement,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  achievement: Achievement | null;
}) {
  const form = useForm<AchievementFormValues>({
    resolver: zodResolver(achievementSchema),
    defaultValues: {
      title: "",
      description: "",
      ruleType: "none",
      threshold: 10,
    },
  });

  useEffect(() => {
    if (!open) return;
    form.reset({
      title: achievement?.title ?? "",
      description: achievement?.description ?? "",
      ruleType: (achievement?.rule?.type ?? "none") as AchievementFormValues["ruleType"],
      threshold: achievement?.rule?.threshold ?? 10,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, achievement?.id]);

  const ruleType = form.watch("ruleType");

  const onSubmit = form.handleSubmit(async (values) => {
    const rule =
      values.ruleType === "none"
        ? null
        : { type: values.ruleType, threshold: values.threshold };
    if (achievement) {
      await updateAchievement(achievement.id, {
        title: values.title,
        description: values.description,
        rule,
      });
      toast.success("Achievement updated");
    } else {
      await createAchievement({
        title: values.title,
        description: values.description,
        rule,
      });
      toast.success("Achievement created", { description: values.title });
    }
    await evaluateAchievements();
    onOpenChange(false);
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>{achievement ? "Edit achievement" : "New achievement"}</DialogTitle>
          <DialogDescription>
            Choose a manual badge you award yourself, or set a threshold that unlocks automatically from
            tracked activity.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={onSubmit} className="space-y-3">
          <FieldRow label="Title" error={form.formState.errors.title?.message} required>
            <Input placeholder="e.g. 100 hours of deep work" autoFocus {...form.register("title")} />
          </FieldRow>

          <FieldRow label="Description">
            <Textarea rows={2} placeholder="Why this milestone matters" {...form.register("description")} />
          </FieldRow>

          <FormGrid>
            <FieldRow label="Rule">
              <Controller
                control={form.control}
                name="ruleType"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Manual (award myself)</SelectItem>
                      <SelectItem value="tasks">Completed tasks</SelectItem>
                      <SelectItem value="sessions_minutes">Focus minutes</SelectItem>
                      <SelectItem value="learning_hours">Learning hours</SelectItem>
                      <SelectItem value="books">Books finished</SelectItem>
                      <SelectItem value="goals">Goals completed</SelectItem>
                      <SelectItem value="streak">Best streak (days)</SelectItem>
                    </SelectContent>
                  </Select>
                )}
              />
            </FieldRow>
            <FieldRow
              label="Threshold"
              hint={ruleType === "none" ? "Not used for manual badges" : undefined}
            >
              <Input
                type="number"
                min={1}
                disabled={ruleType === "none"}
                {...form.register("threshold")}
              />
            </FieldRow>
          </FormGrid>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="accent" disabled={form.formState.isSubmitting}>
              <Award className="size-4" />
              {achievement ? "Save" : "Create"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
