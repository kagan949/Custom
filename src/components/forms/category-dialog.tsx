"use client";

import { useEffect, useState } from "react";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Layers, Pencil, Plus, Trash2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FieldRow } from "./form-field";
import { ColorPicker, IconPicker } from "@/components/shared/color-picker";
import { CategoryIcon } from "@/components/shared/category-icon";
import { categorySchema, type CategoryFormValues } from "@/lib/validation";
import { createCategory, deleteCategory, updateCategory } from "@/lib/repo";
import { CATEGORY_PRESETS, CATEGORY_COLORS } from "@/lib/db";
import { useCategories, useGoals, useTasks } from "@/hooks/use-data";
import { useConfirm } from "@/components/shared/confirm-dialog";
import { cn } from "@/lib/utils";

export function CategoryManagerDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const categories = useCategories();
  const tasks = useTasks();
  const goals = useGoals();
  const { confirm, dialog } = useConfirm();
  const [editingId, setEditingId] = useState<string | null>(null);

  const form = useForm<CategoryFormValues>({
    resolver: zodResolver(categorySchema),
    defaultValues: { name: "", color: CATEGORY_COLORS[0], icon: "Target" },
  });

  useEffect(() => {
    if (!open) {
      setEditingId(null);
      form.reset({ name: "", color: CATEGORY_COLORS[0], icon: "Target" });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const editing = categories.find((category) => category.id === editingId);

  useEffect(() => {
    if (editing) {
      form.reset({ name: editing.name, color: editing.color, icon: editing.icon });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editingId]);

  const color = form.watch("color");
  const icon = form.watch("icon");

  const onSubmit = form.handleSubmit(async (values) => {
    if (editingId) {
      await updateCategory(editingId, values);
      toast.success("Category updated");
    } else {
      await createCategory(values);
      toast.success("Category created", { description: values.name });
    }
    setEditingId(null);
    form.reset({ name: "", color: CATEGORY_COLORS[(categories.length + 1) % CATEGORY_COLORS.length], icon: "Target" });
  });

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-[560px]">
          <DialogHeader>
            <DialogTitle>Categories</DialogTitle>
            <DialogDescription>
              Group goals, tasks, books and sessions. Time is attributed to the category you pick
              on each session.
            </DialogDescription>
          </DialogHeader>

          <div className="max-h-[240px] space-y-1 overflow-y-auto rounded-lg border border-border p-1.5">
            {categories.length === 0 ? (
              <p className="flex items-center gap-2 px-2 py-3 text-[12.5px] text-muted-foreground">
                <Layers className="size-4" /> No categories yet.
              </p>
            ) : (
              categories.map((category) => {
                const taskCount = tasks.filter((task) => task.categoryId === category.id).length;
                const goalCount = goals.filter((goal) => goal.categoryId === category.id).length;
                return (
                  <div
                    key={category.id}
                    className={cn(
                      "flex items-center gap-2 rounded-md px-2 py-1.5 transition-colors hover:bg-secondary/60",
                      editingId === category.id && "bg-secondary",
                    )}
                  >
                    <span
                      className="grid size-7 shrink-0 place-items-center rounded-lg text-white"
                      style={{ backgroundColor: category.color }}
                    >
                      <CategoryIcon name={category.icon} className="size-3.5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-medium">{category.name}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {goalCount} goals · {taskCount} tasks
                      </p>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      aria-label="Edit category"
                      onClick={() => setEditingId(category.id)}
                    >
                      <Pencil className="size-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      aria-label="Delete category"
                      className="text-muted-foreground hover:text-destructive"
                      onClick={() =>
                        confirm({
                          title: `Delete “${category.name}”?`,
                          description:
                            "Items stay, but they will no longer be grouped under this category.",
                          confirmLabel: "Delete category",
                          onConfirm: async () => {
                            await deleteCategory(category.id);
                            if (editingId === category.id) setEditingId(null);
                            toast.success("Category deleted");
                          },
                        })
                      }
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                );
              })
            )}
          </div>

          <form onSubmit={onSubmit} className="space-y-3 rounded-lg border border-border p-3">
            <div className="flex items-center justify-between">
              <p className="text-[12.5px] font-medium">
                {editingId ? "Edit category" : "New category"}
              </p>
              {editingId && (
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  onClick={() => {
                    setEditingId(null);
                    form.reset({ name: "", color: CATEGORY_COLORS[0], icon: "Target" });
                  }}
                >
                  Cancel edit
                </Button>
              )}
            </div>

            <FieldRow label="Name" error={form.formState.errors.name?.message}>
              <div className="relative">
                <span
                  className="absolute left-2.5 top-1/2 grid size-5 -translate-y-1/2 place-items-center rounded text-white"
                  style={{ backgroundColor: color }}
                >
                  <CategoryIcon name={icon} className="size-3" />
                </span>
                <Input placeholder="e.g. Writing" className="pl-9" {...form.register("name")} />
              </div>
            </FieldRow>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <p className="text-[12px] text-muted-foreground">Color</p>
                <Controller
                  control={form.control}
                  name="color"
                  render={({ field }) => (
                    <ColorPicker value={field.value} onChange={field.onChange} />
                  )}
                />
              </div>
              <div className="space-y-1.5">
                <p className="text-[12px] text-muted-foreground">Icon</p>
                <Controller
                  control={form.control}
                  name="icon"
                  render={({ field }) => (
                    <IconPicker value={field.value} onChange={field.onChange} color={color} />
                  )}
                />
              </div>
            </div>

            {!editingId && categories.length < 2 && (
              <div className="flex flex-wrap gap-1.5">
                {CATEGORY_PRESETS.map((preset) => (
                  <button
                    key={preset.name}
                    type="button"
                    onClick={() =>
                      form.reset({ name: preset.name, color: preset.color, icon: preset.icon })
                    }
                    className="rounded-full border border-border px-2 py-0.5 text-[11px] text-muted-foreground transition hover:bg-secondary"
                  >
                    + {preset.name}
                  </button>
                ))}
              </div>
            )}

            <Button type="submit" size="sm" variant="accent" className="w-full">
              <Plus className="size-3.5" />
              {editingId ? "Save category" : "Add category"}
            </Button>
          </form>

          <DialogFooter>
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Done
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {dialog}
    </>
  );
}
