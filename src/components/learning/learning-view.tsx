"use client";

import { useEffect, useMemo, useState } from "react";
import { format } from "date-fns";
import {
  BookMarked,
  CheckCircle2,
  ExternalLink,
  GraduationCap,
  Layers,
  Link2,
  Plus,
  Search,
  Timer,
  Trash2,
  TrendingUp,
} from "lucide-react";
import { toast } from "sonner";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input, Textarea } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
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
import { ChartCard, ChartEmpty } from "@/components/charts/chart-card";
import { CategoryDonut } from "@/components/charts/category-chart";
import { useCategories, useSessions, useTopics } from "@/hooks/use-data";
import { createTopic, deleteTopic, updateTopic } from "@/lib/repo";
import { topicSchema, type TopicFormValues } from "@/lib/validation";
import { learningBreakdown as categoryBreakdown, lastNDaysSeries } from "@/lib/learning-series";
import { formatMinutes, pct, cn } from "@/lib/utils";
import type { LearningTopic } from "@/lib/types";
import { ulid } from "@/lib/learning-series";

export function LearningView() {
  const topics = useTopics();
  const sessions = useSessions();
  const categories = useCategories();
  const { confirm, dialog } = useConfirm();

  const [filter, setFilter] = useState<"all" | LearningTopic["status"]>("all");
  const [query, setQuery] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<LearningTopic | null>(null);

  const learningSessions = useMemo(
    () => sessions.filter((session) => session.kind === "learning"),
    [sessions],
  );

  const stats = useMemo(() => {
    const active = topics.filter((topic) => topic.status === "active");
    const completed = topics.filter((topic) => topic.status === "completed");
    const minutes = learningSessions.reduce((sum, session) => sum + session.minutes, 0);
    const avgProgress =
      active.length > 0
        ? Math.round(active.reduce((sum, topic) => sum + topic.progress, 0) / active.length)
        : 0;
    return { active: active.length, completed: completed.length, minutes, avgProgress };
  }, [topics, learningSessions]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return topics
      .filter((topic) => (filter === "all" ? topic.status !== "completed" : topic.status === filter))
      .filter(
        (topic) =>
          !q ||
          topic.title.toLowerCase().includes(q) ||
          topic.description.toLowerCase().includes(q) ||
          topic.goalText.toLowerCase().includes(q),
      )
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }, [topics, filter, query]);

  const series = useMemo(() => lastNDaysSeries(learningSessions, 30), [learningSessions]);
  const breakdown = useMemo(
    () => categoryBreakdown(learningSessions, categories),
    [learningSessions, categories],
  );

  return (
    <div className="space-y-5">
      <PageHeader
        title="Learning"
        description="Any subject you are learning — with its own goal, sessions, notes and progress. Add as many directions as you like."
        actions={
          <Button
            variant="accent"
            size="sm"
            onClick={() => {
              setEditing(null);
              setDialogOpen(true);
            }}
          >
            <Plus className="size-3.5" /> New topic
          </Button>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Active topics" value={stats.active} icon={GraduationCap} />
        <StatCard
          label="Average progress"
          value={`${stats.avgProgress}%`}
          icon={TrendingUp}
          accent="info"
        />
        <StatCard
          label="Learning time"
          value={formatMinutes(stats.minutes)}
          hint={`${learningSessions.length} sessions`}
          icon={Timer}
          accent="warning"
        />
        <StatCard label="Completed" value={stats.completed} icon={CheckCircle2} accent="success" />
      </div>

      <div className="grid gap-4 xl:grid-cols-12">
        <div className="space-y-4 xl:col-span-8">
          <Card>
            <CardContent className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center">
              <Tabs value={filter} onValueChange={(value) => setFilter(value as typeof filter)}>
                <TabsList>
                  <TabsTrigger value="all">Active</TabsTrigger>
                  <TabsTrigger value="paused">Paused</TabsTrigger>
                  <TabsTrigger value="completed">Completed</TabsTrigger>
                </TabsList>
              </Tabs>
              <div className="relative sm:ml-auto sm:w-[210px]">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search topics…"
                  className="h-8 pl-8 text-[13px]"
                  aria-label="Search topics"
                />
              </div>
            </CardContent>
          </Card>

          {filtered.length === 0 ? (
            <EmptyState
              icon={GraduationCap}
              title={topics.length === 0 ? "No learning topics yet" : "Nothing matches this view"}
              description={
                topics.length === 0
                  ? "Add any subject — a language, a framework, a discipline. Track sessions, notes and results as you go."
                  : "Switch tabs or clear the search to see your other topics."
              }
              action={
                topics.length === 0 ? (
                  <Button
                    variant="accent"
                    size="sm"
                    onClick={() => {
                      setEditing(null);
                      setDialogOpen(true);
                    }}
                  >
                    <Plus className="size-3.5" /> Add your first topic
                  </Button>
                ) : (
                  <Button variant="outline" size="sm" onClick={() => { setFilter("all"); setQuery(""); }}>
                    Clear filters
                  </Button>
                )
              }
              className="py-12"
            />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {filtered.map((topic) => (
                <TopicCard
                  key={topic.id}
                  topic={topic}
                  minutes={learningSessions
                    .filter((session) => session.topicId === topic.id)
                    .reduce((sum, session) => sum + session.minutes, 0)}
                  categoryName={categories.find((category) => category.id === topic.categoryId)?.name}
                  categoryColor={categories.find((category) => category.id === topic.categoryId)?.color}
                  onEdit={() => {
                    setEditing(topic);
                    setDialogOpen(true);
                  }}
                  onProgress={async (progress) => {
                    await updateTopic(topic.id, { progress });
                    toast.success(`Progress set to ${progress}%`, { description: topic.title });
                  }}
                  onDelete={() =>
                    confirm({
                      title: `Delete “${topic.title}”?`,
                      description: "Sessions stay in your history but will no longer be linked.",
                      confirmLabel: "Delete topic",
                      onConfirm: async () => {
                        await deleteTopic(topic.id);
                        toast.success("Topic deleted");
                      },
                    })
                  }
                />
              ))}
            </div>
          )}
        </div>

        <div className="space-y-4 xl:col-span-4">
          <ChartCard title="Learning rhythm" description="Minutes studied over the last 30 days">
            {series.some((point) => point.minutes > 0) ? (
              <LearningChart series={series} />
            ) : (
              <ChartEmpty
                message="No learning sessions yet"
                hint="Run the focus timer in Learning mode with a topic attached."
                height={180}
              />
            )}
          </ChartCard>

          <ChartCard title="Subjects by time" description="Minutes per category">
            <CategoryDonut data={breakdown} height={160} />
          </ChartCard>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-[13.5px]">Recent results</CardTitle>
            </CardHeader>
            <CardContent className="space-y-1.5">
              {learningSessions.filter((session) => session.result).length === 0 ? (
                <p className="text-[12px] text-muted-foreground">
                  No results recorded yet. Add an outcome when you finish a learning session.
                </p>
              ) : (
                learningSessions
                  .filter((session) => session.result)
                  .sort((a, b) => b.startedAt.localeCompare(a.startedAt))
                  .slice(0, 5)
                  .map((session) => (
                    <div key={session.id} className="rounded-lg border border-border/70 px-2.5 py-1.5">
                      <p className="truncate text-[12px] font-medium">{session.title}</p>
                      <p className="line-clamp-2 text-[11px] text-muted-foreground">
                        {session.result}
                      </p>
                      <p className="mt-0.5 text-[10px] text-muted-foreground/80">
                        {format(new Date(session.startedAt), "MMM d")} ·{" "}
                        {formatMinutes(session.minutes)}
                      </p>
                    </div>
                  ))
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <TopicDialog open={dialogOpen} onOpenChange={setDialogOpen} topic={editing} />
      {dialog}
    </div>
  );
}

function LearningChart({ series }: { series: { date: string; label: string; minutes: number }[] }) {
  return <LearningBars data={series.map((point) => ({ label: point.label, minutes: point.minutes }))} />;
}

function LearningBars({ data }: { data: { label: string; minutes: number }[] }) {
  const max = Math.max(...data.map((point) => point.minutes), 1);
  return (
    <div className="flex h-[180px] items-end gap-[3px]">
      {data.map((point, index) => (
        <div key={index} className="group flex flex-1 flex-col items-center justify-end gap-1">
          <span className="text-[9px] tabular-nums text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100">
            {point.minutes > 0 ? point.minutes : ""}
          </span>
          <div
            className="w-full rounded-t bg-info/70 transition-colors group-hover:bg-info"
            style={{ height: `${Math.max(2, (point.minutes / max) * 100)}%` }}
            title={`${point.label}: ${point.minutes} min`}
          />
        </div>
      ))}
    </div>
  );
}

/* -------------------------------- topic card ------------------------------ */

function TopicCard({
  topic,
  minutes,
  categoryName,
  categoryColor,
  onEdit,
  onProgress,
  onDelete,
}: {
  topic: LearningTopic;
  minutes: number;
  categoryName?: string;
  categoryColor?: string;
  onEdit: () => void;
  onProgress: (progress: number) => Promise<void>;
  onDelete: () => void;
}) {
  const [value, setValue] = useState(topic.progress);
  useEffect(() => setValue(topic.progress), [topic.progress]);

  return (
    <Card className="flex h-full flex-col p-3.5">
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5">
          {categoryName && (
            <span
              className="inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[10.5px] font-medium"
              style={{ backgroundColor: `${categoryColor}18`, color: categoryColor }}
            >
              {categoryName}
            </span>
          )}
          <Badge
            variant={
              topic.status === "completed" ? "success" : topic.status === "paused" ? "warning" : "secondary"
            }
            className="capitalize"
          >
            {topic.status}
          </Badge>
        </div>
        <Button
          variant="ghost"
          size="icon-xs"
          className="shrink-0 text-muted-foreground hover:text-destructive"
          onClick={onDelete}
          aria-label="Delete topic"
        >
          <Trash2 className="size-3.5" />
        </Button>
      </div>

      <button
        type="button"
        onClick={onEdit}
        className="mt-1.5 block text-left text-[13.5px] font-semibold leading-snug transition-colors hover:text-accent"
      >
        {topic.title}
      </button>

      {topic.goalText && (
        <p className="mt-1 line-clamp-2 text-[11.5px] leading-relaxed text-muted-foreground">
          <span className="font-medium text-foreground/80">Goal: </span>
          {topic.goalText}
        </p>
      )}

      <div className="mt-2.5">
        <div className="flex items-baseline justify-between text-[11px] text-muted-foreground">
          <span>Progress</span>
          <span className="tabular-nums font-medium text-foreground">{topic.progress}%</span>
        </div>
        <Progress value={topic.progress} className="mt-1 h-1.5" indicatorStyle={{ backgroundColor: categoryColor }} />
      </div>

      <div className="mt-2 flex items-center gap-2 text-[10.5px] text-muted-foreground">
        <span className="inline-flex items-center gap-0.5">
          <Timer className="size-2.5" />
          {formatMinutes(minutes)}
        </span>
        {topic.resources.length > 0 && (
          <span className="inline-flex items-center gap-0.5">
            <Link2 className="size-2.5" />
            {topic.resources.length} resources
          </span>
        )}
      </div>

      <div className="mt-auto flex items-center gap-1.5 pt-2.5">
        <input
          type="range"
          min={0}
          max={100}
          step={5}
          value={value}
          onChange={(event) => setValue(Number(event.target.value))}
          onMouseUp={() => void onProgress(value)}
          onTouchEnd={() => void onProgress(value)}
          className={cn("h-1.5 flex-1 cursor-pointer appearance-none rounded-full bg-secondary accent-accent")}
          aria-label="Topic progress"
        />
        <span className="w-8 shrink-0 text-right text-[10.5px] tabular-nums text-muted-foreground">
          {value}%
        </span>
        <Button
          size="xs"
          variant="outline"
          onClick={() => void onProgress(value)}
          className="shrink-0"
        >
          Set
        </Button>
      </div>
    </Card>
  );
}

/* -------------------------------- topic dialog --------------------------- */

function TopicDialog({
  open,
  onOpenChange,
  topic,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  topic: LearningTopic | null;
}) {
  const categories = useCategories();
  const [resources, setResources] = useState<{ id: string; label: string; url: string }[]>([]);
  const [resourceLabel, setResourceLabel] = useState("");
  const [resourceUrl, setResourceUrl] = useState("");

  const form = useForm<TopicFormValues>({
    resolver: zodResolver(topicSchema),
    defaultValues: {
      title: "",
      description: "",
      categoryId: null,
      goalText: "",
      progress: 0,
      notes: "",
    },
  });

  useEffect(() => {
    if (!open) return;
    form.reset({
      title: topic?.title ?? "",
      description: topic?.description ?? "",
      categoryId: topic?.categoryId ?? null,
      goalText: topic?.goalText ?? "",
      progress: topic?.progress ?? 0,
      notes: topic?.notes ?? "",
    });
    setResources(topic?.resources ?? []);
    setResourceLabel("");
    setResourceUrl("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, topic?.id]);

  const onSubmit = form.handleSubmit(async (values) => {
    if (topic) {
      await updateTopic(topic.id, { ...values, resources });
      toast.success("Topic updated");
    } else {
      await createTopic({ ...values, resources });
      toast.success("Topic created", { description: values.title });
    }
    onOpenChange(false);
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[560px]">
        <DialogHeader>
          <DialogTitle>{topic ? "Edit topic" : "New learning topic"}</DialogTitle>
          <DialogDescription>
            Define what you want to learn and how you will know you got there.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={onSubmit} className="space-y-3">
          <FieldRow label="Topic" error={form.formState.errors.title?.message} required>
            <Input placeholder="e.g. Rust ownership & borrowing" autoFocus {...form.register("title")} />
          </FieldRow>

          <FormGrid>
            <FieldRow label="Category">
              <Controller
                control={form.control}
                name="categoryId"
                render={({ field }) => (
                  <Select
                    value={field.value ?? "none"}
                    onValueChange={(value) => field.onChange(value === "none" ? null : value)}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="No category" />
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
                )}
              />
            </FieldRow>
            <FieldRow label={`Progress: ${form.watch("progress")}%`}>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                {...form.register("progress")}
                className="h-9 w-full cursor-pointer accent-accent"
              />
            </FieldRow>
          </FormGrid>

          <FieldRow label="Learning goal" hint="What will you be able to do when this is done?">
            <Input placeholder="Ship a small CLI using only the standard library" {...form.register("goalText")} />
          </FieldRow>

          <FieldRow label="Description">
            <Textarea rows={2} placeholder="Scope, approach, why it matters…" {...form.register("description")} />
          </FieldRow>

          <FieldRow label="Notes">
            <Textarea rows={2} placeholder="Key takeaways, open questions…" {...form.register("notes")} />
          </FieldRow>

          <div className="rounded-lg border border-border p-2.5">
            <p className="mb-1.5 text-[12px] font-medium">Resources</p>
            {resources.length > 0 && (
              <div className="mb-2 space-y-1">
                {resources.map((resource) => (
                  <div key={resource.id} className="flex items-center gap-1.5">
                    <ExternalLink className="size-3 shrink-0 text-muted-foreground" />
                    <a
                      href={resource.url}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="min-w-0 flex-1 truncate text-[11.5px] text-accent hover:underline"
                    >
                      {resource.label || resource.url}
                    </a>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      onClick={() =>
                        setResources((current) => current.filter((item) => item.id !== resource.id))
                      }
                      aria-label="Remove resource"
                    >
                      <Trash2 className="size-3" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
            <div className="flex gap-1.5">
              <Input
                value={resourceLabel}
                onChange={(event) => setResourceLabel(event.target.value)}
                placeholder="Label"
                className="h-8 w-[110px] text-[12px]"
              />
              <Input
                value={resourceUrl}
                onChange={(event) => setResourceUrl(event.target.value)}
                placeholder="https://…"
                className="h-8 flex-1 text-[12px]"
              />
              <Button
                type="button"
                size="icon-sm"
                variant="outline"
                aria-label="Add resource"
                onClick={() => {
                  if (!resourceUrl.trim()) return;
                  setResources((current) => [
                    ...current,
                    { id: ulid(), label: resourceLabel.trim() || resourceUrl.trim(), url: resourceUrl.trim() },
                  ]);
                  setResourceLabel("");
                  setResourceUrl("");
                }}
              >
                <Plus className="size-3.5" />
              </Button>
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="accent" disabled={form.formState.isSubmitting}>
              <GraduationCap className="size-4" />
              {topic ? "Save topic" : "Create topic"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export { Layers, BookMarked, pct };
