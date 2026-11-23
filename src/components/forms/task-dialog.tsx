"use client";

import { useEffect } from "react";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { CalendarDays, Flag, Timer, Trash2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { FieldRow, FormGrid } from "./form-field";
import { taskSchema, type TaskFormValues } from "@/lib/validation";
import { createTask, deleteTask, updateTask } from "@/lib/repo";
import { useCategories, useGoals } from "@/hooks/use-data";
import { todayKey } from "@/lib/dates";
import type { Task } from "@/lib/types";
import { useConfirm } from "@/components/shared/confirm-dialog";

export function TaskDialog({
  open,
  onOpenChange,
  task,
  defaults,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  task?: Task | null;
  defaults?: Partial<TaskFormValues>;
}) {
  const categories = useCategories();
  const goals = useGoals();
  const { confirm, dialog } = useConfirm();

  const form = useForm<TaskFormValues>({
    resolver: zodResolver(taskSchema),
    defaultValues: {
      title: "",
      notes: "",
      date: todayKey(),
      goalId: null,
      categoryId: null,
      priority: "medium",
      estimateMinutes: 30,
      ...defaults,
    },
  });

  useEffect(() => {
    if (!open) return;
    form.reset({
      title: task?.title ?? "",
      notes: task?.notes ?? "",
      date: task?.date ?? defaults?.date ?? todayKey(),
      goalId: task?.goalId ?? defaults?.goalId ?? null,
      categoryId: task?.categoryId ?? defaults?.categoryId ?? null,
      priority: task?.priority ?? defaults?.priority ?? "medium",
      estimateMinutes: task?.estimateMinutes ?? defaults?.estimateMinutes ?? 30,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, task?.id]);

  const onSubmit = form.handleSubmit(async (values) => {
    if (task) {
      await updateTask(task.id, values);
      toast.success("Task updated");
    } else {
      await createTask(values);
      toast.success("Task created", { description: values.title });
    }
    onOpenChange(false);
  });

  const activeGoals = goals.filter((g) => g.status !== "archived");

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-[540px]">
          <DialogHeader>
            <DialogTitle>{task ? "Edit task" : "New task"}</DialogTitle>
            <DialogDescription>
              {task
                ? "Update the details of this task."
                : "Add a single concrete action. Link it to a goal to move that goal forward automatically."}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={onSubmit} className="space-y-3.5">
            <FieldRow label="Title" htmlFor="task-title" error={form.formState.errors.title?.message} required>
              <Input
                id="task-title"
                placeholder="e.g. Draft the chapter outline"
                autoFocus
                {...form.register("title")}
              />
            </FieldRow>

            <FormGrid>
              <FieldRow label="Date" htmlFor="task-date" error={form.formState.errors.date?.message}>
                <div className="relative">
                  <CalendarDays className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
                  <Input id="task-date" type="date" className="pl-8" {...form.register("date")} />
                </div>
              </FieldRow>

              <FieldRow label="Priority" error={form.formState.errors.priority?.message}>
                <Controller
                  control={form.control}
                  name="priority"
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger>
                        <span className="flex items-center gap-2">
                          <Flag className="size-3.5 text-muted-foreground" />
                          <SelectValue />
                        </span>
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="low">Low</SelectItem>
                        <SelectItem value="medium">Medium</SelectItem>
                        <SelectItem value="high">High</SelectItem>
                      </SelectContent>
                    </Select>
                  )}
                />
              </FieldRow>
            </FormGrid>

            <FormGrid>
              <FieldRow label="Category">
                <Controller
                  control={form.control}
                  name="categoryId"
                  render={({ field }) => (
                    <Select
                      value={field.value ?? "none"}
                      onValueChange={(v) => field.onChange(v === "none" ? null : v)}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="No category" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">No category</SelectItem>
                        {categories.map((c) => (
                          <SelectItem key={c.id} value={c.id}>
                            <span className="flex items-center gap-2">
                              <span
                                className="size-2 rounded-full"
                                style={{ backgroundColor: c.color }}
                              />
                              {c.name}
                            </span>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </FieldRow>

              <FieldRow label="Goal">
                <Controller
                  control={form.control}
                  name="goalId"
                  render={({ field }) => (
                    <Select
                      value={field.value ?? "none"}
                      onValueChange={(v) => field.onChange(v === "none" ? null : v)}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Not linked" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">Not linked</SelectItem>
                        {activeGoals.map((g) => (
                          <SelectItem key={g.id} value={g.id}>
                            {g.title}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </FieldRow>
            </FormGrid>

            <FieldRow
              label="Estimated minutes"
              htmlFor="task-estimate"
              error={form.formState.errors.estimateMinutes?.message}
              hint="Used for plan vs. actual comparisons."
            >
              <div className="relative">
                <Timer className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="task-estimate"
                  type="number"
                  min={0}
                  step={5}
                  className="pl-8"
                  {...form.register("estimateMinutes")}
                />
              </div>
            </FieldRow>

            <FieldRow label="Notes" error={form.formState.errors.notes?.message}>
              <Textarea
                placeholder="Optional context, links or a definition of done…"
                rows={3}
                {...form.register("notes")}
              />
            </FieldRow>

            <DialogFooter className="pt-1">
              {task && (
                <Button
                  type="button"
                  variant="ghost"
                  className="mr-auto text-destructive hover:bg-destructive/10 hover:text-destructive"
                  onClick={() =>
                    confirm({
                      title: "Delete this task?",
                      description: `“${task.title}” will be permanently removed.`,
                      confirmLabel: "Delete task",
                      onConfirm: async () => {
                        await deleteTask(task.id);
                        toast.success("Task deleted");
                        onOpenChange(false);
                      },
                    })
                  }
                >
                  <Trash2 className="size-4" /> Delete
                </Button>
              )}
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="accent" disabled={form.formState.isSubmitting}>
                {task ? "Save changes" : "Create task"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      {dialog}
    </>
  );
}
