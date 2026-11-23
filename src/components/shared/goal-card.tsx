"use client";

import { useState } from "react";
import { motion } from "motion/react";
import {
  Archive,
  ArrowUpRight,
  CalendarClock,
  CheckCircle2,
  MoreHorizontal,
  Pause,
  Pencil,
  Play,
  Plus,
  Target,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ProgressRing } from "./progress-ring";
import { GoalDialog } from "@/components/forms/goal-dialog";
import { useConfirm } from "./confirm-dialog";
import { computeGoalProgress, deleteGoal, setGoalStatus, updateGoal } from "@/lib/repo";
import { useCategories, useTasks } from "@/hooks/use-data";
import { daysBetweenKeys, parseKey, todayKey } from "@/lib/dates";
import type { Goal } from "@/lib/types";
import { cn } from "@/lib/utils";
import { format } from "date-fns";

const STATUS_BADGE: Record<Goal["status"], { label: string; variant: "success" | "secondary" | "warning" | "outline" }> = {
  active: { label: "Active", variant: "secondary" },
  completed: { label: "Completed", variant: "success" },
  paused: { label: "Paused", variant: "warning" },
  archived: { label: "Archived", variant: "outline" },
};

export function GoalCard({ goal, dense = false }: { goal: Goal; dense?: boolean }) {
  const categories = useCategories();
  const tasks = useTasks();
  const { confirm, dialog } = useConfirm();
  const [editOpen, setEditOpen] = useState(false);

  const category = categories.find((c) => c.id === goal.categoryId);
  const metrics = computeGoalProgress(goal, tasks);
  const status = STATUS_BADGE[goal.status];
  const daysLeft = daysBetweenKeys(todayKey(), goal.deadline);
  const overdue = daysLeft < 0 && goal.status === "active";

  return (
    <>
      <motion.div
        layout
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
        whileHover={{ y: -2 }}
      >
        <Card className={cn("group relative h-full gap-0 overflow-hidden p-4", dense && "p-3.5")}>
          <div
            className="absolute inset-x-0 top-0 h-[3px]"
            style={{ backgroundColor: category?.color ?? "hsl(var(--accent))", opacity: 0.85 }}
          />
          <div className="flex items-start justify-between gap-2">
            <div className="flex min-w-0 items-center gap-1.5">
              {category && (
                <span
                  className="inline-flex shrink-0 items-center gap-1 rounded-full px-1.5 py-0.5 text-[10.5px] font-medium"
                  style={{ backgroundColor: `${category.color}18`, color: category.color }}
                >
                  {category.name}
                </span>
              )}
              <Badge variant={status.variant}>{status.label}</Badge>
            </div>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon-xs"
                  className="-mr-1 -mt-1 shrink-0 opacity-60 transition-opacity group-hover:opacity-100"
                  aria-label="Goal actions"
                >
                  <MoreHorizontal className="size-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="min-w-[11.5rem]">
                <DropdownMenuItem onClick={() => setEditOpen(true)}>
                  <Pencil /> Edit goal
                </DropdownMenuItem>
                {goal.status !== "completed" ? (
                  <DropdownMenuItem
                    onClick={async () => {
                      await setGoalStatus(goal.id, "completed");
                      toast.success("Goal completed", { description: goal.title });
                    }}
                  >
                    <CheckCircle2 /> Mark complete
                  </DropdownMenuItem>
                ) : (
                  <DropdownMenuItem
                    onClick={async () => {
                      await setGoalStatus(goal.id, "active");
                      toast.success("Goal reopened");
                    }}
                  >
                    <Play /> Reopen
                  </DropdownMenuItem>
                )}
                {goal.status === "active" ? (
                  <DropdownMenuItem
                    onClick={async () => {
                      await setGoalStatus(goal.id, "paused");
                      toast.success("Goal paused");
                    }}
                  >
                    <Pause /> Pause
                  </DropdownMenuItem>
                ) : null}
                {goal.status !== "archived" && (
                  <DropdownMenuItem
                    onClick={async () => {
                      await setGoalStatus(goal.id, "archived");
                      toast.success("Goal archived");
                    }}
                  >
                    <Archive /> Archive
                  </DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  variant="destructive"
                  onClick={() =>
                    confirm({
                      title: "Delete this goal?",
                      description: `“${goal.title}” will be deleted. Its tasks stay, but become unlinked.`,
                      confirmLabel: "Delete goal",
                      onConfirm: async () => {
                        await deleteGoal(goal.id);
                        toast.success("Goal deleted");
                      },
                    })
                  }
                >
                  <Trash2 /> Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          <button
            type="button"
            onClick={() => setEditOpen(true)}
            className="mt-2 block text-left text-[14.5px] font-semibold leading-snug tracking-[-0.01em] transition-colors hover:text-accent"
          >
            {goal.title}
          </button>
          {goal.description && !dense && (
            <p className="mt-1 line-clamp-2 text-[12.5px] leading-relaxed text-muted-foreground">
              {goal.description}
            </p>
          )}

          <div className="mt-3 flex items-center gap-3">
            <ProgressRing value={metrics.progress} size={dense ? 46 : 52} strokeWidth={5} color={category?.color}>
              <span className="numeric text-[11.5px] font-semibold">{metrics.progress}%</span>
            </ProgressRing>
            <div className="min-w-0 flex-1 space-y-1.5">
              {goal.targetValue > 0 && (
                <div>
                  <div className="flex items-baseline justify-between text-[11.5px]">
                    <span className="text-muted-foreground">
                      {goal.metricLabel || "Progress"}
                    </span>
                    <span className="numeric font-medium">
                      {goal.currentValue} / {goal.targetValue}
                    </span>
                  </div>
                  <Progress
                    value={metrics.metricProgress}
                    className="h-1"
                    indicatorStyle={{ backgroundColor: category?.color }}
                  />
                </div>
              )}
              {goal.milestones.length > 0 && (
                <div className="flex items-center gap-1 text-[11.5px] text-muted-foreground">
                  <Target className="size-3" />
                  {goal.milestones.filter((m) => m.done).length}/{goal.milestones.length} stages
                </div>
              )}
              {metrics.linkedTotal > 0 && (
                <div className="flex items-center gap-1 text-[11.5px] text-muted-foreground">
                  <CheckCircle2 className="size-3" />
                  {metrics.linkedDone}/{metrics.linkedTotal} tasks
                </div>
              )}
            </div>
          </div>

          <div className="mt-3 flex items-center justify-between border-t border-border/70 pt-2.5 text-[11.5px]">
            <span
              className={cn(
                "inline-flex items-center gap-1",
                overdue ? "font-medium text-destructive" : "text-muted-foreground",
              )}
            >
              <CalendarClock className="size-3" />
              {format(parseKey(goal.deadline), "MMM d, yyyy")}
              {goal.status === "active" && (
                <span className="text-muted-foreground/80">
                  {overdue
                    ? `· ${Math.abs(daysLeft)}d overdue`
                    : daysLeft === 0
                      ? "· due today"
                      : `· ${daysLeft}d left`}
                </span>
              )}
            </span>
            <Button
              variant="ghost"
              size="xs"
              className="text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100"
              onClick={() => setEditOpen(true)}
            >
              Details <ArrowUpRight className="size-3" />
            </Button>
          </div>

          {goal.smart && !dense && (
            <div className="mt-2 flex flex-wrap gap-1">
              {(["specific", "measurable", "achievable", "relevant", "timeBound"] as const)
                .filter((key) => goal.smart?.[key])
                .map((key) => (
                  <span
                    key={key}
                    className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-muted-foreground"
                  >
                    {key === "timeBound" ? "T" : (key[0] ?? "").toUpperCase()}
                  </span>
                ))}
            </div>
          )}
        </Card>
      </motion.div>

      <GoalDialog open={editOpen} onOpenChange={setEditOpen} goal={goal} />
      {dialog}
    </>
  );
}

export function GoalMiniRow({ goal }: { goal: Goal }) {
  const tasks = useTasks();
  const categories = useCategories();
  const metrics = computeGoalProgress(goal, tasks);
  const category = categories.find((c) => c.id === goal.categoryId);

  return (
    <div className="flex items-center gap-2.5 py-2">
      <span
        className="grid size-7 shrink-0 place-items-center rounded-lg"
        style={{
          backgroundColor: `${category?.color ?? "#7C5CFC"}18`,
          color: category?.color ?? "#7C5CFC",
        }}
      >
        <Target className="size-3.5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[12.5px] font-medium leading-tight">{goal.title}</p>
        <div className="mt-1 flex items-center gap-1.5">
          <Progress
            value={metrics.progress}
            className="h-1 max-w-[120px]"
            indicatorStyle={{ backgroundColor: category?.color }}
          />
          <span className="numeric text-[10.5px] text-muted-foreground">{metrics.progress}%</span>
        </div>
      </div>
      <span className="shrink-0 text-[10.5px] text-muted-foreground">
        {format(parseKey(goal.deadline), "MMM d")}
      </span>
    </div>
  );
}

export { Plus, updateGoal };
