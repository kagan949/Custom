"use client";

import { useState } from "react";
import { CornerDownLeft, Plus, Target } from "lucide-react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { createTask } from "@/lib/repo";
import { useGoals } from "@/hooks/use-data";
import { todayKey } from "@/lib/dates";
import { useUIStore } from "@/store/ui-store";
import { cn } from "@/lib/utils";

/** Inline one-line capture for today's list. */
export function QuickTaskInput({ date }: { date?: string }) {
  const goals = useGoals();
  const openQuickAdd = useUIStore((s) => s.openQuickAdd);
  const [title, setTitle] = useState("");
  const [goalId, setGoalId] = useState("none");
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!title.trim() || busy) return;
    setBusy(true);
    try {
      await createTask({
        title,
        date: date ?? todayKey(),
        goalId: goalId === "none" ? null : goalId,
      });
      setTitle("");
      toast.success("Task added");
    } finally {
      setBusy(false);
    }
  }

  const activeGoals = goals.filter((goal) => goal.status === "active");

  return (
    <form onSubmit={submit} className="flex flex-col gap-2 sm:flex-row">
      <div className="relative flex-1">
        <Plus className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="Add a task for today…"
          className="pl-8 pr-16"
          aria-label="Quick task title"
        />
        <span
          className={cn(
            "pointer-events-none absolute right-2 top-1/2 flex -translate-y-1/2 items-center gap-0.5 rounded border border-border bg-secondary px-1 py-0.5 font-mono text-[10px] text-muted-foreground transition-opacity",
            title ? "opacity-100" : "opacity-0",
          )}
        >
          <CornerDownLeft className="size-2.5" />
        </span>
      </div>
      <div className="flex gap-2">
        <Select value={goalId} onValueChange={setGoalId}>
          <SelectTrigger className="w-[142px] shrink-0">
            <span className="flex items-center gap-1.5 truncate">
              <Target className="size-3.5 text-muted-foreground" />
              <SelectValue placeholder="Link goal" />
            </span>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="none">No goal</SelectItem>
            {activeGoals.map((goal) => (
              <SelectItem key={goal.id} value={goal.id}>
                {goal.title}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button type="submit" variant="accent" disabled={busy || !title.trim()}>
          Add
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => openQuickAdd("task", { presetDate: date })}
          className="hidden px-2.5 sm:inline-flex"
          aria-label="Open detailed task form"
        >
          <Plus className="size-3.5" />
        </Button>
      </div>
    </form>
  );
}
