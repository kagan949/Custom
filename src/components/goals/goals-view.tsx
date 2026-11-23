"use client";

import { useMemo, useState } from "react";
import { Plus, Search, SlidersHorizontal, Target, Layers, LayoutGrid, List } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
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
import { GoalCard } from "@/components/shared/goal-card";
import { GoalDialog } from "@/components/forms/goal-dialog";
import { CategoryManagerDialog } from "@/components/forms/category-dialog";
import { useCategories, useGoals, useTasks } from "@/hooks/use-data";
import { computeGoalProgress } from "@/lib/repo";
import { monthKey, parseKey, weekKey, yearKey } from "@/lib/dates";
import type { Goal, GoalHorizon, GoalStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

type StatusFilter = "all" | GoalStatus;

export function GoalsView() {
  const goals = useGoals();
  const tasks = useTasks();
  const categories = useCategories();

  const [horizon, setHorizon] = useState<GoalHorizon | "all">("all");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [categoryId, setCategoryId] = useState<string>("all");
  const [query, setQuery] = useState("");
  const [categoryDialog, setCategoryDialog] = useState(false);
  const [goalDialog, setGoalDialog] = useState(false);
  const [editingGoal, setEditingGoal] = useState<Goal | null>(null);

  const stats = useMemo(() => {
    const active = goals.filter((goal) => goal.status === "active");
    const completed = goals.filter((goal) => goal.status === "completed");
    const avg =
      active.length > 0
        ? Math.round(
            active.reduce((sum, goal) => sum + computeGoalProgress(goal, tasks).progress, 0) /
              active.length,
          )
        : 0;
    const dueSoon = active.filter((goal) => {
      const diff =
        (parseKey(goal.deadline).getTime() - Date.now()) / (1000 * 60 * 60 * 24);
      return diff >= 0 && diff <= 7;
    }).length;
    return { active: active.length, completed: completed.length, avg, dueSoon, total: goals.length };
  }, [goals, tasks]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return goals
      .filter((goal) => (horizon === "all" ? true : goal.horizon === horizon))
      .filter((goal) => (status === "all" ? goal.status !== "archived" : goal.status === status))
      .filter((goal) => (categoryId === "all" ? true : goal.categoryId === categoryId))
      .filter(
        (goal) =>
          !q ||
          goal.title.toLowerCase().includes(q) ||
          goal.description.toLowerCase().includes(q),
      )
      .sort((a, b) => {
        if (a.status !== b.status) {
          const order: Record<GoalStatus, number> = {
            active: 0,
            paused: 1,
            completed: 2,
            archived: 3,
          };
          return order[a.status] - order[b.status];
        }
        return a.deadline.localeCompare(b.deadline);
      });
  }, [goals, horizon, status, categoryId, query]);

  const grouped = useMemo(() => {
    return {
      active: filtered.filter((goal) => goal.status === "active"),
      paused: filtered.filter((goal) => goal.status === "paused"),
      completed: filtered.filter((goal) => goal.status === "completed"),
      archived: filtered.filter((goal) => goal.status === "archived"),
    };
  }, [filtered]);

  function openNew() {
    setEditingGoal(null);
    setGoalDialog(true);
  }

  const horizonCounts = {
    yearly: goals.filter((goal) => goal.horizon === "yearly" && goal.status !== "archived").length,
    monthly: goals.filter((goal) => goal.horizon === "monthly" && goal.status !== "archived").length,
    weekly: goals.filter((goal) => goal.horizon === "weekly" && goal.status !== "archived").length,
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="My goals"
        description="Every ambition with its measurable result, stages and linked tasks. Progress updates automatically as you complete work."
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => setCategoryDialog(true)}>
              <Layers className="size-3.5" /> Categories
            </Button>
            <Button variant="accent" size="sm" onClick={openNew}>
              <Plus className="size-3.5" /> New goal
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Active goals" value={stats.active} icon={Target} />
        <StatCard
          label="Average progress"
          value={`${stats.avg}%`}
          icon={LayoutGrid}
          accent="success"
        />
        <StatCard label="Completed" value={stats.completed} icon={SlidersHorizontal} accent="info" />
        <StatCard
          label="Due within 7 days"
          value={stats.dueSoon}
          icon={List}
          accent="warning"
          hint={`${stats.total} goals in total`}
        />
      </div>

      <Card>
        <CardContent className="space-y-3 px-4 py-3">
          <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
            <Tabs
              value={horizon}
              onValueChange={(value) => setHorizon(value as GoalHorizon | "all")}
            >
              <TabsList className="w-full lg:w-auto">
                <TabsTrigger value="all">All</TabsTrigger>
                <TabsTrigger value="yearly">
                  Yearly <Badge variant="outline" className="ml-1 h-4 px-1">{horizonCounts.yearly}</Badge>
                </TabsTrigger>
                <TabsTrigger value="monthly">
                  Monthly <Badge variant="outline" className="ml-1 h-4 px-1">{horizonCounts.monthly}</Badge>
                </TabsTrigger>
                <TabsTrigger value="weekly">
                  Weekly <Badge variant="outline" className="ml-1 h-4 px-1">{horizonCounts.weekly}</Badge>
                </TabsTrigger>
              </TabsList>
            </Tabs>

            <div className="flex flex-1 flex-col gap-2 sm:flex-row lg:justify-end">
              <div className="relative sm:w-[210px]">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search goals…"
                  className="h-8 pl-8 text-[13px]"
                  aria-label="Search goals"
                />
              </div>
              <Select value={status} onValueChange={(value) => setStatus(value as StatusFilter)}>
                <SelectTrigger size="sm" className="sm:w-[132px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All statuses</SelectItem>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="paused">Paused</SelectItem>
                  <SelectItem value="completed">Completed</SelectItem>
                  <SelectItem value="archived">Archived</SelectItem>
                </SelectContent>
              </Select>
              <Select value={categoryId} onValueChange={setCategoryId}>
                <SelectTrigger size="sm" className="sm:w-[146px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All categories</SelectItem>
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
          </div>
        </CardContent>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Target}
          title={goals.length === 0 ? "No goals yet" : "No goals match these filters"}
          description={
            goals.length === 0
              ? "Start with one meaningful goal for this year. Break it into stages and link daily tasks to it."
              : "Try clearing the search, status or category filters."
          }
          action={
            goals.length === 0 ? (
              <Button variant="accent" size="sm" onClick={openNew}>
                <Plus className="size-3.5" /> Create your first goal
              </Button>
            ) : (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setQuery("");
                  setStatus("all");
                  setCategoryId("all");
                  setHorizon("all");
                }}
              >
                Clear filters
              </Button>
            )
          }
          className="py-16"
        />
      ) : (
        <div className="space-y-6">
          {(["active", "paused", "completed", "archived"] as const).map((group) => {
            const items = grouped[group];
            if (items.length === 0) return null;
            return (
              <section key={group} className="space-y-2.5">
                <div className="flex items-center gap-2">
                  <h2 className={cn("text-[12px] font-semibold uppercase tracking-[0.08em] text-muted-foreground")}>
                    {group === "active"
                      ? "In progress"
                      : group === "paused"
                        ? "Paused"
                        : group === "completed"
                          ? "Completed"
                          : "Archived"}
                  </h2>
                  <Badge variant="outline">{items.length}</Badge>
                </div>
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {items.map((goal) => (
                    <GoalCard key={goal.id} goal={goal} />
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}

      <GoalDialog
        open={goalDialog}
        onOpenChange={(open) => {
          setGoalDialog(open);
          if (!open) setEditingGoal(null);
        }}
        goal={editingGoal}
        defaultHorizon={horizon === "all" ? "yearly" : horizon}
      />
      <CategoryManagerDialog open={categoryDialog} onOpenChange={setCategoryDialog} />
    </div>
  );
}

export const currentKeys = { year: yearKey(), month: monthKey(), week: weekKey() };
