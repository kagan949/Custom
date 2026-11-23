"use client";

import { useState } from "react";
import { addDays } from "date-fns";
import { toast } from "sonner";
import {
  ArrowRight,
  CalendarDays,
  CalendarPlus,
  Copy,
  MoreHorizontal,
  Pencil,
  Timer,
  Trash2,
} from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { TaskDialog } from "@/components/forms/task-dialog";
import { useConfirm } from "./confirm-dialog";
import { createTask, deleteTask, moveTask, toggleTask, updateTask } from "@/lib/repo";
import { useCategories, useGoals } from "@/hooks/use-data";
import { dateKey, parseKey, relativeDayLabel, todayKey, weekKey } from "@/lib/dates";
import type { Task } from "@/lib/types";
import { cn, formatMinutes } from "@/lib/utils";

const PRIORITY_STYLES: Record<Task["priority"], { label: string; className: string }> = {
  high: { label: "High", className: "bg-destructive/10 text-destructive" },
  medium: { label: "Medium", className: "bg-warning/12 text-warning" },
  low: { label: "Low", className: "bg-muted text-muted-foreground" },
};

export function TaskRow({
  task,
  showDate = false,
  compact = false,
}: {
  task: Task;
  showDate?: boolean;
  compact?: boolean;
}) {
  const categories = useCategories();
  const goals = useGoals();
  const { confirm, dialog } = useConfirm();
  const [editOpen, setEditOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const category = categories.find((c) => c.id === task.categoryId);
  const goal = goals.find((g) => g.id === task.goalId);
  const priority = PRIORITY_STYLES[task.priority];

  async function handleToggle(checked: boolean) {
    setBusy(true);
    try {
      await toggleTask(task.id, checked);
      if (checked) {
        toast.success("Nice — task completed", { description: task.title });
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div
        className={cn(
          "group flex items-start gap-2.5 rounded-lg px-2 py-2 transition-colors hover:bg-secondary/50",
          compact && "py-1.5",
        )}
      >
        <Checkbox
          checked={task.done}
          disabled={busy}
          onCheckedChange={(checked) => handleToggle(Boolean(checked))}
          className="mt-0.5"
          aria-label={`Mark “${task.title}” as ${task.done ? "incomplete" : "complete"}`}
        />
        <div className="min-w-0 flex-1">
          <button
            type="button"
            onClick={() => setEditOpen(true)}
            className={cn(
              "block w-full text-left text-[13.5px] leading-snug transition-colors hover:text-accent",
              task.done && "text-muted-foreground line-through",
            )}
          >
            {task.title}
          </button>
          <div className="mt-1 flex flex-wrap items-center gap-1.5">
            {showDate && (
              <Badge variant="outline" className="gap-1">
                <CalendarDays className="size-2.5" />
                {relativeDayLabel(task.date)}
              </Badge>
            )}
            {goal && (
              <Badge variant="accent" className="max-w-[190px]">
                <ArrowRight className="size-2.5" />
                <span className="truncate">{goal.title}</span>
              </Badge>
            )}
            {category && (
              <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                <span className="size-1.5 rounded-full" style={{ backgroundColor: category.color }} />
                {category.name}
              </span>
            )}
            {task.priority !== "medium" && (
              <span className={cn("rounded px-1.5 py-0.5 text-[10.5px] font-medium", priority.className)}>
                {priority.label}
              </span>
            )}
            {task.estimateMinutes > 0 && (
              <span className="inline-flex items-center gap-0.5 text-[11px] text-muted-foreground">
                <Timer className="size-2.5" />
                {formatMinutes(task.estimateMinutes)}
              </span>
            )}
          </div>
        </div>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon-xs"
              className="shrink-0 opacity-0 transition-opacity focus-visible:opacity-100 group-hover:opacity-100 data-[state=open]:opacity-100"
              aria-label="Task actions"
            >
              <MoreHorizontal className="size-3.5" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="min-w-[11rem]">
            <DropdownMenuItem onClick={() => setEditOpen(true)}>
              <Pencil /> Edit task
            </DropdownMenuItem>
            <DropdownMenuSub>
              <DropdownMenuSubTrigger>
                <CalendarPlus /> Move to
              </DropdownMenuSubTrigger>
              <DropdownMenuSubContent>
                <DropdownMenuItem
                  onClick={async () => {
                    await moveTask(task.id, dateKey(addDays(parseKey(task.date), 1)));
                    toast.success("Moved to tomorrow");
                  }}
                >
                  Tomorrow
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={async () => {
                    const next = addDays(parseKey(task.date), 7);
                    await moveTask(task.id, dateKey(next));
                    toast.success(`Moved to ${relativeDayLabel(dateKey(next))}`);
                  }}
                >
                  Next week
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={async () => {
                    await moveTask(task.id, todayKey());
                    toast.success("Moved to today");
                  }}
                >
                  Today
                </DropdownMenuItem>
              </DropdownMenuSubContent>
            </DropdownMenuSub>
            <DropdownMenuItem
              onClick={async () => {
                await createTask({
                  title: task.title,
                  notes: task.notes,
                  date: task.date,
                  goalId: task.goalId,
                  categoryId: task.categoryId,
                  priority: task.priority,
                  estimateMinutes: task.estimateMinutes,
                });
                toast.success("Task duplicated");
              }}
            >
              <Copy /> Duplicate
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuLabel>Priority</DropdownMenuLabel>
            {(["low", "medium", "high"] as const).map((level) => (
              <DropdownMenuItem
                key={level}
                onClick={async () => {
                  await updateTask(task.id, { priority: level });
                  toast.success(`Priority set to ${level}`);
                }}
                className={cn(task.priority === level && "bg-secondary")}
              >
                Set {level}
              </DropdownMenuItem>
            ))}
            <DropdownMenuSeparator />
            <DropdownMenuItem
              variant="destructive"
              onClick={() =>
                confirm({
                  title: "Delete this task?",
                  description: `“${task.title}” will be removed permanently.`,
                  confirmLabel: "Delete",
                  onConfirm: async () => {
                    await deleteTask(task.id);
                    toast.success("Task deleted");
                  },
                })
              }
            >
              <Trash2 /> Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <TaskDialog open={editOpen} onOpenChange={setEditOpen} task={task} />
      {dialog}
    </>
  );
}

export function TaskGroup({
  title,
  tasks,
  showDate,
  emptyLabel,
  action,
}: {
  title: string;
  tasks: Task[];
  showDate?: boolean;
  emptyLabel?: string;
  action?: React.ReactNode;
}) {
  return (
    <div>
      <div className="mb-1 flex items-center justify-between gap-2 px-2">
        <div className="flex items-center gap-1.5">
          <h3 className="text-[12px] font-semibold uppercase tracking-[0.07em] text-muted-foreground">
            {title}
          </h3>
          <Badge variant="outline" className="tabular-nums">
            {tasks.length}
          </Badge>
        </div>
        {action}
      </div>
      {tasks.length === 0 ? (
        <p className="px-2 py-3 text-[12.5px] text-muted-foreground">{emptyLabel ?? "Nothing here."}</p>
      ) : (
        <div className="space-y-0.5">
          {tasks.map((task) => (
            <TaskRow key={task.id} task={task} showDate={showDate} />
          ))}
        </div>
      )}
    </div>
  );
}

export { weekKey };
