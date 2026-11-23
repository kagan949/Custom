"use client";

import { useEffect, useState } from "react";
import { Controller, useFieldArray, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { format } from "date-fns";
import {
  Check,
  Gauge,
  ListChecks,
  Plus,
  Sparkles,
  Target,
  Trash2,
  X,
} from "lucide-react";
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
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { FieldRow, FormGrid } from "./form-field";
import { PeriodInput } from "@/components/shared/period-picker";
import { goalSchema, type GoalFormValues } from "@/lib/validation";
import { createGoal, deleteGoal, updateGoal, defaultPeriodKey, recomputeGoal } from "@/lib/repo";
import { useCategories } from "@/hooks/use-data";
import { dateKey, monthRange, parseKey, todayKey, weekRange, yearRange } from "@/lib/dates";
import type { Goal, GoalHorizon } from "@/lib/types";
import { useConfirm } from "@/components/shared/confirm-dialog";
import { cn } from "@/lib/utils";

function horizonDefaults(horizon: GoalHorizon) {
  const periodKey = defaultPeriodKey(horizon);
  const range =
    horizon === "yearly"
      ? yearRange(periodKey)
      : horizon === "monthly"
        ? monthRange(periodKey)
        : weekRange(periodKey);
  return {
    periodKey,
    startDate: dateKey(range.start),
    deadline: dateKey(range.end),
  };
}

export function GoalDialog({
  open,
  onOpenChange,
  goal,
  defaultHorizon,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  goal?: Goal | null;
  defaultHorizon?: GoalHorizon;
}) {
  const categories = useCategories();
  const { confirm, dialog } = useConfirm();
  const [smartEnabled, setSmartEnabled] = useState(false);

  const form = useForm<GoalFormValues>({
    resolver: zodResolver(goalSchema),
    defaultValues: {
      title: "",
      description: "",
      categoryId: null,
      horizon: defaultHorizon ?? "yearly",
      ...horizonDefaults(defaultHorizon ?? "yearly"),
      metricLabel: "",
      targetValue: 0,
      currentValue: 0,
      progress: 0,
      priority: "medium",
      milestones: [],
      smart: null,
      useSmart: false,
    },
  });

  const { fields, append, remove } = useFieldArray({ control: form.control, name: "milestones" });
  const horizon = form.watch("horizon");

  useEffect(() => {
    if (!open) return;
    if (goal) {
      form.reset({
        title: goal.title,
        description: goal.description,
        categoryId: goal.categoryId,
        horizon: goal.horizon,
        periodKey: goal.periodKey,
        startDate: goal.startDate,
        deadline: goal.deadline,
        metricLabel: goal.metricLabel,
        targetValue: goal.targetValue,
        currentValue: goal.currentValue,
        progress: goal.manualProgress ?? 0,
        priority: goal.priority,
        milestones: goal.milestones,
        smart: goal.smart,
        useSmart: Boolean(goal.smart),
      });
      setSmartEnabled(Boolean(goal.smart));
    } else {
      const initialHorizon = defaultHorizon ?? "yearly";
      form.reset({
        title: "",
        description: "",
        categoryId: null,
        horizon: initialHorizon,
        ...horizonDefaults(initialHorizon),
        metricLabel: "",
        targetValue: 0,
        currentValue: 0,
        progress: 0,
        priority: "medium",
        milestones: [],
        smart: null,
        useSmart: false,
      });
      setSmartEnabled(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, goal?.id, defaultHorizon]);

  function handleHorizonChange(next: GoalHorizon) {
    form.setValue("horizon", next);
    const defaults = horizonDefaults(next);
    form.setValue("periodKey", defaults.periodKey);
    form.setValue("startDate", defaults.startDate);
    form.setValue("deadline", defaults.deadline);
  }

  const onSubmit = form.handleSubmit(async (values) => {
    const { progress, ...rest } = values;
    const payload = {
      ...rest,
      // an explicit percentage is a floor; derived progress still takes over when higher
      manualProgress: progress,
      smart: smartEnabled
        ? {
            specific: values.smart?.specific ?? "",
            measurable: values.smart?.measurable ?? "",
            achievable: values.smart?.achievable ?? "",
            relevant: values.smart?.relevant ?? "",
            timeBound: values.smart?.timeBound ?? "",
          }
        : null,
    };
    if (goal) {
      await updateGoal(goal.id, payload);
      await recomputeGoal(goal.id);
      toast.success("Goal updated");
    } else {
      await createGoal({ ...payload, progress });
      toast.success("Goal created", { description: values.title });
    }
    onOpenChange(false);
  });

  const smartFields: { key: keyof NonNullable<Goal["smart"]>; label: string; hint: string }[] = [
    { key: "specific", label: "S — Specific", hint: "What exactly will you achieve?" },
    { key: "measurable", label: "M — Measurable", hint: "How will you measure success?" },
    { key: "achievable", label: "A — Achievable", hint: "Why is this realistic right now?" },
    { key: "relevant", label: "R — Relevant", hint: "Why does it matter to you?" },
    { key: "timeBound", label: "T — Time-bound", hint: "By when will it be done?" },
  ];

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-[640px]">
          <DialogHeader>
            <DialogTitle>{goal ? "Edit goal" : "New goal"}</DialogTitle>
            <DialogDescription>
              Break a big ambition into measurable stages. Progress is computed from milestones,
              metric values and linked tasks.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={onSubmit} className="space-y-4">
            <div className="rounded-lg border border-border bg-secondary/40 p-2.5">
              <Tabs
                value={horizon}
                onValueChange={(v) => handleHorizonChange(v as GoalHorizon)}
              >
                <TabsList className="w-full bg-card">
                  <TabsTrigger value="yearly" className="flex-1">
                    Yearly
                  </TabsTrigger>
                  <TabsTrigger value="monthly" className="flex-1">
                    Monthly
                  </TabsTrigger>
                  <TabsTrigger value="weekly" className="flex-1">
                    Weekly
                  </TabsTrigger>
                </TabsList>
              </Tabs>
            </div>

            <FieldRow label="Goal title" error={form.formState.errors.title?.message} required>
              <Input placeholder="e.g. Read 24 books this year" autoFocus {...form.register("title")} />
            </FieldRow>

            <FieldRow label="Description">
              <Textarea
                rows={2}
                placeholder="Why this goal, and what does success look like?"
                {...form.register("description")}
              />
            </FieldRow>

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
                              <span className="size-2 rounded-full" style={{ backgroundColor: c.color }} />
                              {c.name}
                            </span>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </FieldRow>
              <FieldRow label="Priority">
                <Controller
                  control={form.control}
                  name="priority"
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger>
                        <SelectValue />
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
              <FieldRow label="Period" error={form.formState.errors.periodKey?.message}>
                <Controller
                  control={form.control}
                  name="periodKey"
                  render={({ field }) => (
                    <PeriodInput
                      horizon={horizon}
                      value={field.value}
                      onChange={(value) => {
                        field.onChange(value);
                        if (horizon === "monthly") {
                          const range = monthRange(value);
                          form.setValue("startDate", dateKey(range.start));
                          form.setValue("deadline", dateKey(range.end));
                        }
                        if (horizon === "weekly") {
                          const range = weekRange(value);
                          form.setValue("startDate", dateKey(range.start));
                          form.setValue("deadline", dateKey(range.end));
                        }
                      }}
                    />
                  )}
                />
              </FieldRow>
              <div className="grid grid-cols-2 gap-3">
                <FieldRow label="Start" error={form.formState.errors.startDate?.message}>
                  <Input type="date" {...form.register("startDate")} />
                </FieldRow>
                <FieldRow label="Deadline" error={form.formState.errors.deadline?.message}>
                  <Input type="date" {...form.register("deadline")} />
                </FieldRow>
              </div>
            </FormGrid>

            <div className="rounded-lg border border-border p-3">
              <div className="mb-2 flex items-center gap-2">
                <Gauge className="size-3.5 text-accent" />
                <p className="text-[12.5px] font-medium">Measurable result</p>
                <Badge variant="outline" className="ml-auto">
                  optional
                </Badge>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <FieldRow label="Unit" className="col-span-2 sm:col-span-1">
                  <Input placeholder="books" {...form.register("metricLabel")} />
                </FieldRow>
                <FieldRow label="Target" error={form.formState.errors.targetValue?.message}>
                  <Input type="number" min={0} step="any" {...form.register("targetValue")} />
                </FieldRow>
                <FieldRow label="Current" error={form.formState.errors.currentValue?.message}>
                  <Input type="number" min={0} step="any" {...form.register("currentValue")} />
                </FieldRow>
                <FieldRow label="Manual %" hint="Optional floor" error={form.formState.errors.progress?.message}>
                  <Input type="number" min={0} max={100} {...form.register("progress")} />
                </FieldRow>
              </div>
              <p className="mt-2 text-[11.5px] leading-relaxed text-muted-foreground">
                Leave the target at 0 if this goal is driven purely by stages and tasks.
              </p>
            </div>

            <div className="rounded-lg border border-border p-3">
              <div className="mb-2 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ListChecks className="size-3.5 text-accent" />
                  <p className="text-[12.5px] font-medium">Stages</p>
                  <Badge variant="outline">{fields.length}</Badge>
                </div>
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  onClick={() => append({ id: `tmp_${Date.now()}_${fields.length}`, title: "", done: false, weight: 1 })}
                >
                  <Plus className="size-3" /> Add stage
                </Button>
              </div>
              {fields.length === 0 ? (
                <p className="rounded-md border border-dashed border-border/80 px-3 py-4 text-center text-[12px] text-muted-foreground">
                  No stages yet — add checkpoints to make progress measurable.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {fields.map((field, index) => (
                    <div key={field.id} className="flex items-center gap-1.5">
                      <Controller
                        control={form.control}
                        name={`milestones.${index}.done`}
                        render={({ field: doneField }) => (
                          <button
                            type="button"
                            aria-label="Toggle stage"
                            onClick={() => doneField.onChange(!doneField.value)}
                            className={cn(
                              "grid size-6 shrink-0 place-items-center rounded-md border transition",
                              doneField.value
                                ? "border-accent bg-accent text-accent-foreground"
                                : "border-input text-transparent hover:border-muted-foreground/50",
                            )}
                          >
                            <Check className="size-3.5" strokeWidth={3} />
                          </button>
                        )}
                      />
                      <Input
                        placeholder={`Stage ${index + 1}`}
                        className="h-8 text-[13px]"
                        {...form.register(`milestones.${index}.title`)}
                      />
                      <Input
                        type="number"
                        step="0.5"
                        min="0.1"
                        aria-label="Weight"
                        className="h-8 w-16 text-center text-[13px]"
                        {...form.register(`milestones.${index}.weight`)}
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => remove(index)}
                        aria-label="Remove stage"
                      >
                        <X className="size-3.5" />
                      </Button>
                    </div>
                  ))}
                  <p className="pt-1 text-[11px] text-muted-foreground">
                    Weight controls how much each stage contributes to total progress.
                  </p>
                </div>
              )}
            </div>

            <div className="rounded-lg border border-border p-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Sparkles className="size-3.5 text-accent" />
                  <div>
                    <p className="text-[12.5px] font-medium">SMART framework</p>
                    <p className="text-[11.5px] text-muted-foreground">
                      Define the five criteria behind a well-formed goal.
                    </p>
                  </div>
                </div>
                <Switch
                  checked={smartEnabled}
                  onCheckedChange={(checked) => {
                    setSmartEnabled(checked);
                    form.setValue("useSmart", checked);
                  }}
                  aria-label="Enable SMART"
                />
              </div>
              {smartEnabled && (
                <div className="mt-3 space-y-2.5">
                  {smartFields.map((item) => (
                    <div key={item.key} className="space-y-1">
                      <Label className="text-[11.5px] text-muted-foreground">
                        {item.label} — <span className="font-normal">{item.hint}</span>
                      </Label>
                      <Input
                        className="h-8 text-[13px]"
                        {...form.register(`smart.${item.key}` as const)}
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>

            <DialogFooter className="pt-1">
              {goal && (
                <Button
                  type="button"
                  variant="ghost"
                  className="mr-auto text-destructive hover:bg-destructive/10 hover:text-destructive"
                  onClick={() =>
                    confirm({
                      title: "Delete this goal?",
                      description: `“${goal.title}” will be removed. Linked tasks stay but become unlinked.`,
                      confirmLabel: "Delete goal",
                      onConfirm: async () => {
                        await deleteGoal(goal.id);
                        toast.success("Goal deleted");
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
                <Target className="size-4" />
                {goal ? "Save changes" : "Create goal"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      {dialog}
    </>
  );
}

export function goalPeriodLabel(goal: Goal): string {
  if (goal.horizon === "yearly") return goal.periodKey;
  if (goal.horizon === "monthly") return format(parseKey(`${goal.periodKey}-01`), "MMMM yyyy");
  return goal.periodKey.replace("-W", " · W");
}

void todayKey;
