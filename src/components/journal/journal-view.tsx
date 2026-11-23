"use client";

import { useEffect, useMemo, useState } from "react";
import { format } from "date-fns";
import {
  BookHeart,
  CalendarDays,
  Heart,
  Pencil,
  Plus,
  Search,
  Smile,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input, Textarea } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { useConfirm } from "@/components/shared/confirm-dialog";
import { FieldRow } from "@/components/forms/form-field";
import { useJournal } from "@/hooks/use-data";
import { createJournalEntry, deleteJournalEntry, updateJournalEntry } from "@/lib/repo";
import { journalSchema, type JournalFormValues } from "@/lib/validation";
import { parseKey, todayKey } from "@/lib/dates";
import type { JournalEntry } from "@/lib/types";
import { cn } from "@/lib/utils";

const MOODS: { value: 1 | 2 | 3 | 4 | 5; label: string; emoji: string }[] = [
  { value: 1, label: "Rough", emoji: "😖" },
  { value: 2, label: "Low", emoji: "😕" },
  { value: 3, label: "Neutral", emoji: "😐" },
  { value: 4, label: "Good", emoji: "🙂" },
  { value: 5, label: "Great", emoji: "🤩" },
];

export function JournalView() {
  const entries = useJournal();
  const { confirm, dialog } = useConfirm();
  const [query, setQuery] = useState("");
  const [moodFilter, setMoodFilter] = useState<number | "all">("all");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<JournalEntry | null>(null);

  const form = useForm<JournalFormValues>({
    resolver: zodResolver(journalSchema),
    defaultValues: {
      date: todayKey(),
      title: "",
      content: "",
      mood: 3,
      gratitude: "",
      tags: [],
    },
  });

  useEffect(() => {
    if (!open) return;
    form.reset({
      date: editing?.date ?? todayKey(),
      title: editing?.title ?? "",
      content: editing?.content ?? "",
      mood: editing?.mood ?? 3,
      gratitude: editing?.gratitude ?? "",
      tags: editing?.tags ?? [],
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, editing?.id]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return entries
      .filter((entry) => (moodFilter === "all" ? true : entry.mood === moodFilter))
      .filter(
        (entry) =>
          !q ||
          entry.title.toLowerCase().includes(q) ||
          entry.content.toLowerCase().includes(q) ||
          entry.gratitude.toLowerCase().includes(q),
      );
  }, [entries, query, moodFilter]);

  const stats = useMemo(() => {
    const thisMonth = format(new Date(), "yyyy-MM");
    const monthly = entries.filter((entry) => entry.date.startsWith(thisMonth));
    const avgMood =
      entries.length > 0
        ? entries.reduce((sum, entry) => sum + entry.mood, 0) / entries.length
        : 0;
    const words = entries.reduce(
      (sum, entry) => sum + entry.content.split(/\s+/).filter(Boolean).length,
      0,
    );
    return { total: entries.length, monthly: monthly.length, avgMood, words };
  }, [entries]);

  const onSubmit = form.handleSubmit(async (values) => {
    const payload = { ...values, mood: values.mood as JournalEntry["mood"] };
    if (editing) {
      await updateJournalEntry(editing.id, payload);
      toast.success("Entry updated");
    } else {
      await createJournalEntry(payload);
      toast.success("Entry saved");
    }
    setOpen(false);
    setEditing(null);
  });

  return (
    <div className="space-y-5">
      <PageHeader
        title="Journal"
        description="A private log of how the work actually felt. Mood and notes make patterns visible over time."
        actions={
          <Button
            variant="accent"
            size="sm"
            onClick={() => {
              setEditing(null);
              setOpen(true);
            }}
          >
            <Plus className="size-3.5" /> New entry
          </Button>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Entries" value={stats.total} icon={BookHeart} />
        <StatCard label="This month" value={stats.monthly} icon={CalendarDays} accent="info" />
        <StatCard
          label="Average mood"
          value={stats.avgMood ? `${stats.avgMood.toFixed(1)}/5` : "—"}
          icon={Smile}
          accent="warning"
        />
        <StatCard label="Words written" value={stats.words} icon={Pencil} accent="success" />
      </div>

      <Card>
        <CardContent className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search entries…"
              className="h-8 pl-8 text-[13px]"
              aria-label="Search journal"
            />
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setMoodFilter("all")}
              className={cn(
                "rounded-md px-2 py-1 text-[11.5px] transition-colors",
                moodFilter === "all" ? "bg-secondary font-medium" : "text-muted-foreground hover:text-foreground",
              )}
            >
              All moods
            </button>
            {MOODS.map((mood) => (
              <button
                key={mood.value}
                type="button"
                title={mood.label}
                onClick={() => setMoodFilter(moodFilter === mood.value ? "all" : mood.value)}
                className={cn(
                  "grid size-7 place-items-center rounded-md text-[14px] transition-colors",
                  moodFilter === mood.value ? "bg-secondary ring-1 ring-border" : "hover:bg-secondary/60",
                )}
              >
                {mood.emoji}
              </button>
            ))}
          </div>
        </CardContent>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState
          icon={BookHeart}
          title={entries.length === 0 ? "No journal entries yet" : "Nothing matches this search"}
          description={
            entries.length === 0
              ? "Write a short entry about today: what moved forward, what was hard, what you are grateful for."
              : "Try a different mood filter or clear the search."
          }
          action={
            entries.length === 0 ? (
              <Button
                variant="accent"
                size="sm"
                onClick={() => {
                  setEditing(null);
                  setOpen(true);
                }}
              >
                <Plus className="size-3.5" /> Write first entry
              </Button>
            ) : (
              <Button variant="outline" size="sm" onClick={() => { setQuery(""); setMoodFilter("all"); }}>
                Clear filters
              </Button>
            )
          }
          className="py-14"
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((entry) => {
            const mood = MOODS.find((item) => item.value === entry.mood) ?? MOODS[2];
            return (
              <Card key={entry.id} className="group p-4">
                <div className="flex items-start gap-3">
                  <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-secondary text-[18px]">
                    {mood.emoji}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-[14px] font-semibold">{entry.title}</p>
                      <Badge variant="outline" className="tabular-nums">
                        {format(parseKey(entry.date), "EEE, MMM d yyyy")}
                      </Badge>
                      <Badge variant="secondary">{mood.label}</Badge>
                    </div>
                    {entry.content && (
                      <p className="mt-1.5 whitespace-pre-wrap text-[12.5px] leading-relaxed text-muted-foreground">
                        {entry.content}
                      </p>
                    )}
                    {entry.gratitude && (
                      <p className="mt-1.5 flex items-start gap-1 text-[12px] text-warning">
                        <Heart className="mt-0.5 size-3 shrink-0" />
                        {entry.gratitude}
                      </p>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100">
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      aria-label="Edit entry"
                      onClick={() => {
                        setEditing(entry);
                        setOpen(true);
                      }}
                    >
                      <Pencil className="size-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      className="text-muted-foreground hover:text-destructive"
                      aria-label="Delete entry"
                      onClick={() =>
                        confirm({
                          title: "Delete this entry?",
                          description: entry.title,
                          confirmLabel: "Delete entry",
                          onConfirm: async () => {
                            await deleteJournalEntry(entry.id);
                            toast.success("Entry deleted");
                          },
                        })
                      }
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Dialog
        open={open}
        onOpenChange={(value) => {
          setOpen(value);
          if (!value) setEditing(null);
        }}
      >
        <DialogContent className="sm:max-w-[600px]">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit entry" : "New journal entry"}</DialogTitle>
            <DialogDescription>
              Stored only in this browser. Write freely — nobody else can read it.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={onSubmit} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-[1fr_150px]">
              <FieldRow label="Title" error={form.formState.errors.title?.message} required>
                <Input placeholder="The day in one line" autoFocus {...form.register("title")} />
              </FieldRow>
              <FieldRow label="Date" error={form.formState.errors.date?.message}>
                <Input type="date" {...form.register("date")} />
              </FieldRow>
            </div>

            <FieldRow label="How did today feel?">
              <div className="flex gap-1.5">
                {MOODS.map((mood) => {
                  const active = form.watch("mood") === mood.value;
                  return (
                    <button
                      key={mood.value}
                      type="button"
                      onClick={() => form.setValue("mood", mood.value)}
                      className={cn(
                        "flex flex-1 flex-col items-center gap-0.5 rounded-lg border py-1.5 transition-colors",
                        active ? "border-accent bg-accent-soft/60" : "border-border hover:bg-secondary/60",
                      )}
                    >
                      <span className="text-[16px]">{mood.emoji}</span>
                      <span className="text-[10px] text-muted-foreground">{mood.label}</span>
                    </button>
                  );
                })}
              </div>
            </FieldRow>

            <FieldRow label="Entry">
              <Textarea
                rows={7}
                placeholder="What did you move forward today? What got in the way? What will you do differently tomorrow?"
                {...form.register("content")}
              />
            </FieldRow>

            <FieldRow label="Grateful for">
              <Input placeholder="One thing worth appreciating" {...form.register("gratitude")} />
            </FieldRow>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="accent" disabled={form.formState.isSubmitting}>
                <BookHeart className="size-4" />
                {editing ? "Save entry" : "Save entry"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {dialog}
    </div>
  );
}
