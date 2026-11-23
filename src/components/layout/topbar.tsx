"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { format } from "date-fns";
import { Bell, Command, Plus, Search, Target } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useUIStore } from "@/store/ui-store";
import { useSettings, useTasks } from "@/hooks/use-data";
import { todayKey } from "@/lib/dates";
import { initials } from "@/lib/utils";
import { NAV_GROUPS, SidebarToggle } from "./sidebar";

const TITLES: Record<string, string> = Object.fromEntries(
  NAV_GROUPS.flatMap((group) => group.items.map((item) => [item.href, item.label])),
);

export function Topbar() {
  const pathname = usePathname();
  const settings = useSettings();
  const tasks = useTasks();
  const openQuickAdd = useUIStore((s) => s.openQuickAdd);
  const setCommandOpen = useUIStore((s) => s.setCommandOpen);

  const today = todayKey();
  const openToday = tasks.filter((t) => t.date === today && !t.done).length;

  return (
    <header className="sticky top-0 z-30 border-b border-border/60 glass">
      <div className="flex h-14 items-center gap-2 px-3 sm:px-5">
        <SidebarToggle />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[11px] font-medium uppercase tracking-[0.12em] text-muted-foreground">
            {TITLES[pathname] ?? "ASCEND"}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setCommandOpen(true)}
          className="hidden h-8 items-center gap-2 rounded-lg border border-border bg-card px-2.5 text-[12.5px] text-muted-foreground shadow-xs transition hover:bg-secondary md:flex"
        >
          <Search className="size-3.5" />
          <span>Search…</span>
          <kbd className="ml-6 flex items-center gap-0.5 rounded border border-border bg-secondary px-1 py-0.5 font-mono text-[10px]">
            <Command className="size-2.5" />K
          </kbd>
        </button>

        <Button
          variant="ghost"
          size="icon-sm"
          className="md:hidden"
          onClick={() => setCommandOpen(true)}
          aria-label="Search"
        >
          <Search className="size-[17px]" />
        </Button>

        <Link href="/daily-tasks" className="relative hidden sm:block" aria-label="Open tasks">
          <Button variant="ghost" size="icon-sm" tabIndex={-1}>
            <Bell className="size-[17px]" />
          </Button>
          {openToday > 0 && (
            <span className="pointer-events-none absolute -right-0.5 -top-0.5 grid min-w-[16px] place-items-center rounded-full bg-accent px-1 text-[9.5px] font-semibold leading-[16px] text-accent-foreground">
              {openToday}
            </span>
          )}
        </Link>

        <Button variant="accent" size="sm" className="gap-1.5" onClick={() => openQuickAdd("task")}>
          <Plus className="size-3.5" strokeWidth={2.4} />
          <span className="hidden sm:inline">Quick add</span>
        </Button>

        <Link
          href="/settings"
          className="ml-0.5 grid size-8 shrink-0 place-items-center rounded-full bg-secondary text-[11.5px] font-semibold text-secondary-foreground ring-1 ring-border transition hover:ring-foreground/25"
          aria-label="Open settings"
        >
          {settings.userName ? initials(settings.userName) : <Target className="size-4" />}
        </Link>
      </div>
      <div className="hidden h-6 items-center border-t border-border/40 px-5 text-[11.5px] text-muted-foreground sm:flex">
        <LocalDate />
      </div>
    </header>
  );
}

import { useEffect, useState } from "react";
function LocalDate() {
  const [label, setLabel] = useState<string | null>(null);
  useEffect(() => setLabel(format(new Date(), "EEEE, d MMMM yyyy")), []);
  return <span>{label ?? "\u00a0"}</span>;
}
