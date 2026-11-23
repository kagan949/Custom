"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  CornerDownLeft,
  Plus,
  Search,
  Target,
} from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { useUIStore } from "@/store/ui-store";
import { useBooks, useGoals, useTasks } from "@/hooks/use-data";
import { NAV_GROUPS } from "./sidebar";
import { cn } from "@/lib/utils";
import { formatMinutes } from "@/lib/utils";

type Result =
  | { type: "nav"; id: string; label: string; href: string; hint: string }
  | { type: "goal"; id: string; label: string; href: string; hint: string }
  | { type: "task"; id: string; label: string; href: string; hint: string }
  | { type: "book"; id: string; label: string; href: string; hint: string }
  | { type: "action"; id: string; label: string; action: () => void; hint: string };

export function CommandPalette() {
  const open = useUIStore((s) => s.commandOpen);
  const setOpen = useUIStore((s) => s.setCommandOpen);
  const openQuickAdd = useUIStore((s) => s.openQuickAdd);
  const router = useRouter();
  const goals = useGoals();
  const tasks = useTasks();
  const books = useBooks();
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen(!useUIStore.getState().commandOpen);
      }
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [setOpen]);

  useEffect(() => {
    if (open) {
      setQuery("");
      setActiveIndex(0);
      setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [open]);

  const results = useMemo<Result[]>(() => {
    const q = query.trim().toLowerCase();
    const nav: Result[] = NAV_GROUPS.flatMap((group) =>
      group.items.map((item) => ({
        type: "nav" as const,
        id: `nav-${item.href}`,
        label: item.label,
        href: item.href,
        hint: group.title,
      })),
    );
    const actions: Result[] = [
      {
        type: "action",
        id: "new-task",
        label: "Create a task",
        hint: "Action",
        action: () => {
          setOpen(false);
          openQuickAdd("task");
        },
      },
      {
        type: "action",
        id: "new-goal",
        label: "Create a goal",
        hint: "Action",
        action: () => {
          setOpen(false);
          openQuickAdd("goal");
        },
      },
    ];
    const goalResults: Result[] = goals
      .filter((goal) => goal.status !== "archived")
      .map((goal) => ({
        type: "goal" as const,
        id: `goal-${goal.id}`,
        label: goal.title,
        href: `/goals?goal=${goal.id}`,
        hint: "Goal",
      }));
    const taskResults: Result[] = tasks
      .filter((task) => !task.done)
      .map((task) => ({
        type: "task" as const,
        id: `task-${task.id}`,
        label: task.title,
        href: `/daily-tasks?date=${task.date}`,
        hint: `Task · ${task.date} · ${formatMinutes(task.estimateMinutes)}`,
      }));
    const bookResults: Result[] = books.map((book) => ({
      type: "book" as const,
      id: `book-${book.id}`,
      label: book.title,
      href: `/reading?book=${book.id}`,
      hint: "Book",
    }));

    const all = [...actions, ...nav, ...goalResults, ...taskResults, ...bookResults];
    if (!q) return [...actions, ...nav].slice(0, 9);
    return all
      .filter(
        (item) =>
          item.label.toLowerCase().includes(q) || item.hint.toLowerCase().includes(q),
      )
      .slice(0, 12);
  }, [query, goals, tasks, books, openQuickAdd, setOpen]);

  function run(result: Result) {
    if (result.type === "action") {
      result.action();
      return;
    }
    setOpen(false);
    router.push(result.href);
  }

  const ICONS = {
    nav: ArrowRight,
    goal: Target,
    task: CalendarDays,
    book: BookOpen,
    action: Plus,
  } as const;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent
        showClose={false}
        className="top-[18%] max-w-[560px] translate-y-0 gap-0 p-0 sm:top-[20%]"
      >
        <DialogTitle className="sr-only">Search ASCEND</DialogTitle>
        <div className="flex items-center gap-2 border-b border-border px-3">
          <Search className="size-4 shrink-0 text-muted-foreground" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={(event) => {
              if (event.key === "ArrowDown") {
                event.preventDefault();
                setActiveIndex((i) => Math.min(i + 1, results.length - 1));
              } else if (event.key === "ArrowUp") {
                event.preventDefault();
                setActiveIndex((i) => Math.max(i - 1, 0));
              } else if (event.key === "Enter") {
                event.preventDefault();
                const result = results[activeIndex];
                if (result) run(result);
              }
            }}
            placeholder="Search goals, tasks, books or jump to a page…"
            className="h-12 w-full bg-transparent text-[14px] outline-none placeholder:text-muted-foreground/70"
          />
          <kbd className="shrink-0 rounded border border-border bg-secondary px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
            ESC
          </kbd>
        </div>

        <div className="max-h-[52dvh] overflow-y-auto p-1.5">
          {results.length === 0 ? (
            <p className="px-3 py-8 text-center text-[13px] text-muted-foreground">
              Nothing matches “{query}”.
            </p>
          ) : (
            results.map((result, index) => {
              const Icon = ICONS[result.type];
              return (
                <button
                  key={result.id}
                  type="button"
                  onMouseEnter={() => setActiveIndex(index)}
                  onClick={() => run(result)}
                  className={cn(
                    "flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left transition-colors",
                    index === activeIndex ? "bg-secondary" : "hover:bg-secondary/60",
                  )}
                >
                  <Icon className="size-4 shrink-0 text-muted-foreground" />
                  <span className="min-w-0 flex-1 truncate text-[13px]">{result.label}</span>
                  <span className="shrink-0 text-[11px] text-muted-foreground">{result.hint}</span>
                  {index === activeIndex && (
                    <CornerDownLeft className="size-3.5 shrink-0 text-muted-foreground" />
                  )}
                </button>
              );
            })
          )}
        </div>

        <div className="flex items-center gap-3 border-t border-border px-3 py-2 text-[11px] text-muted-foreground">
          <span className="flex items-center gap-1">
            <kbd className="rounded border border-border px-1 font-mono">↑</kbd>
            <kbd className="rounded border border-border px-1 font-mono">↓</kbd> navigate
          </span>
          <span className="flex items-center gap-1">
            <kbd className="rounded border border-border px-1 font-mono">↵</kbd> open
          </span>
        </div>
      </DialogContent>
    </Dialog>
  );
}
