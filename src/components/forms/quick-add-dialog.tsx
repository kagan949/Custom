"use client";

import { useState } from "react";
import { toast } from "sonner";
import { CalendarPlus, ListTodo, Plus, Target } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useUIStore } from "@/store/ui-store";
import { createTask, createGoal, defaultPeriodKey } from "@/lib/repo";
import { useCategories, useGoals } from "@/hooks/use-data";
import { todayKey } from "@/lib/dates";
import type { GoalHorizon } from "@/lib/types";
import { GoalDialog } from "./goal-dialog";

/**
 * One-field capture used from the dashboard and the global "+" button.
 * Press Enter to add and keep the dialog open for rapid capture.
 */
export function QuickAddDialog() {
  const quickAdd = useUIStore((s) => s.quickAdd);
  const close = useUIStore((s) => s.closeQuickAdd);
  const setQuickAddMode = useUIStore((s) => s.setQuickAddMode);
  const categories = useCategories();
  const goals = useGoals();

  const [title, setTitle] = useState("");
  const [date, setDate] = useState(todayKey());
  const [goalId, setGoalId] = useState<string>("none");
  const [categoryId, setCategoryId] = useState<string>("none");
  const [horizon, setHorizon] = useState<GoalHorizon>("yearly");
  const [goalDialogOpen, setGoalDialogOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const mode = quickAdd.mode;

  async function submitTask() {
    if (!title.trim()) return;
    setBusy(true);
    try {
      await createTask({
        title,
        date,
        goalId: goalId === "none" ? null : goalId,
        categoryId: categoryId === "none" ? null : categoryId,
      });
      toast.success("Task added", { description: title });
      setTitle("");
    } finally {
      setBusy(false);
    }
  }

  async function submitGoal() {
    if (!title.trim()) return;
    setBusy(true);
    try {
      await createGoal({
        title,
        horizon,
        periodKey: defaultPeriodKey(horizon),
        categoryId: categoryId === "none" ? null : categoryId,
      });
      toast.success("Goal added", { description: title });
      setTitle("");
    } finally {
      setBusy(false);
    }
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (mode === "task") await submitTask();
    else await submitGoal();
  }

  const activeGoals = goals.filter((g) => g.status === "active");

  return (
    <>
      <Dialog open={quickAdd.open} onOpenChange={(open) => !open && close()}>
        <DialogContent className="sm:max-w-[520px]">
          <DialogHeader>
            <DialogTitle>Quick add</DialogTitle>
            <DialogDescription>
              Capture it now — refine the details later from its page.
            </DialogDescription>
          </DialogHeader>

          <Tabs
            value={mode}
            onValueChange={(value) => setQuickAddMode(value as "task" | "goal")}
          >
            <TabsList className="w-full">
              <TabsTrigger value="task" className="flex-1">
                <ListTodo className="size-3.5" /> Task
              </TabsTrigger>
              <TabsTrigger value="goal" className="flex-1">
                <Target className="size-3.5" /> Goal
              </TabsTrigger>
            </TabsList>
          </Tabs>

          <form onSubmit={handleSubmit} className="space-y-3">
            <Input
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={mode === "task" ? "What needs to get done?" : "What do you want to achieve?"}
              className="h-11 text-[15px]"
            />

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {mode === "task" ? (
                <>
                  <div className="relative">
                    <CalendarPlus className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      type="date"
                      value={date ?? todayKey()}
                      onChange={(e) => setDate(e.target.value)}
                      className="pl-8"
                    />
                  </div>
                  <Select value={goalId} onValueChange={setGoalId}>
                    <SelectTrigger>
                      <SelectValue placeholder="Link a goal" />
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
                </>
              ) : (
                <>
                  <Select
                    value={horizon}
                    onValueChange={(value) => setHorizon(value as GoalHorizon)}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="yearly">Yearly goal</SelectItem>
                      <SelectItem value="monthly">Monthly goal</SelectItem>
                      <SelectItem value="weekly">Weekly goal</SelectItem>
                    </SelectContent>
                  </Select>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setGoalDialogOpen(true)}
                    className="justify-start"
                  >
                    <Plus className="size-3.5" /> Full goal editor
                  </Button>
                </>
              )}
              <Select value={categoryId} onValueChange={setCategoryId}>
                <SelectTrigger className="sm:col-span-1">
                  <SelectValue placeholder="Category" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No category</SelectItem>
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

            <div className="flex items-center justify-end gap-2 pt-1">
              <Button type="button" variant="ghost" onClick={close}>
                Close
              </Button>
              <Button type="submit" variant="accent" disabled={busy || !title.trim()}>
                {mode === "task" ? "Add task" : "Add goal"}
                <span className="ml-1 hidden rounded border border-white/25 px-1 text-[10px] font-normal opacity-70 sm:inline">
                  ↵
                </span>
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <GoalDialog
        open={goalDialogOpen}
        onOpenChange={(open) => {
          setGoalDialogOpen(open);
          if (!open) close();
        }}
        defaultHorizon={horizon}
      />
    </>
  );
}
