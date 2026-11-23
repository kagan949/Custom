"use client";

import { useEffect, useMemo, useState } from "react";
import { format } from "date-fns";
import {
  BookOpen,
  BookMarked,
  CheckCircle2,
  Library,
  NotebookPen,
  Pause,
  Play,
  Plus,
  Search,
  StickyNote,
  Timer,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input, Textarea } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Label } from "@/components/ui/label";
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
import { MinutesTrendChart } from "@/components/charts/tasks-chart";
import { useBookNotes, useBooks, useCategories, useSessions } from "@/hooks/use-data";
import {
  addBookNote,
  createBook,
  deleteBook,
  deleteBookNote,
  updateBook,
} from "@/lib/repo";
import { bookSchema, type BookFormValues } from "@/lib/validation";
import { daySeries, lastNDaysSeries } from "@/lib/reading-series";
import { formatMinutes, hexToRgba, pct, cn } from "@/lib/utils";
import type { Book } from "@/lib/types";
import { CATEGORY_COLORS } from "@/lib/db";

export function ReadingView() {
  const books = useBooks();
  const sessions = useSessions();
  const { confirm, dialog } = useConfirm();

  const [statusFilter, setStatusFilter] = useState<"all" | Book["status"]>("all");
  const [query, setQuery] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Book | null>(null);
  const [notesBookId, setNotesBookId] = useState<string | null>(null);

  const readingSessions = useMemo(
    () => sessions.filter((session) => session.kind === "reading"),
    [sessions],
  );

  const stats = useMemo(() => {
    const reading = books.filter((book) => book.status === "reading");
    const finished = books.filter((book) => book.status === "finished");
    const pagesRead = books.reduce((sum, book) => sum + book.currentPage, 0);
    const totalMinutes = readingSessions.reduce((sum, session) => sum + session.minutes, 0);
    return {
      reading: reading.length,
      finished: finished.length,
      pagesRead,
      totalMinutes,
      planned: books.filter((book) => book.status === "planned").length,
    };
  }, [books, readingSessions]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return books
      .filter((book) => (statusFilter === "all" ? book.status !== "finished" : book.status === statusFilter))
      .filter(
        (book) =>
          !q || book.title.toLowerCase().includes(q) || book.author.toLowerCase().includes(q),
      )
      .sort((a, b) => {
        if (a.status !== b.status) return a.status === "reading" ? -1 : 1;
        return b.updatedAt.localeCompare(a.updatedAt);
      });
  }, [books, statusFilter, query]);

  const series = useMemo(
    () => lastNDaysSeries(readingSessions, 30),
    [readingSessions],
  );

  const notesBook = books.find((book) => book.id === notesBookId) ?? null;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Reading"
        description="Your library with page-level progress. Log reading sessions with the timer and they count toward reading analytics."
        actions={
          <Button
            variant="accent"
            size="sm"
            onClick={() => {
              setEditing(null);
              setDialogOpen(true);
            }}
          >
            <Plus className="size-3.5" /> Add book
          </Button>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Currently reading" value={stats.reading} icon={BookOpen} />
        <StatCard label="Finished" value={stats.finished} icon={CheckCircle2} accent="success" />
        <StatCard
          label="Pages read"
          value={stats.pagesRead}
          hint={`${books.length} books in library`}
          icon={BookMarked}
          accent="info"
        />
        <StatCard
          label="Reading time"
          value={formatMinutes(stats.totalMinutes)}
          hint={`${readingSessions.length} sessions`}
          icon={Timer}
          accent="warning"
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-12">
        <div className="space-y-4 xl:col-span-8">
          <Card>
            <CardContent className="space-y-3 px-4 py-3">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <Tabs value={statusFilter} onValueChange={(value) => setStatusFilter(value as typeof statusFilter)}>
                  <TabsList>
                    <TabsTrigger value="all">Active</TabsTrigger>
                    <TabsTrigger value="reading">Reading</TabsTrigger>
                    <TabsTrigger value="planned">Planned</TabsTrigger>
                    <TabsTrigger value="paused">Paused</TabsTrigger>
                    <TabsTrigger value="finished">Finished</TabsTrigger>
                  </TabsList>
                </Tabs>
                <div className="relative sm:ml-auto sm:w-[200px]">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Search library…"
                    className="h-8 pl-8 text-[13px]"
                    aria-label="Search books"
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {filtered.length === 0 ? (
            <EmptyState
              icon={Library}
              title={books.length === 0 ? "Your library is empty" : "No books match this view"}
              description={
                books.length === 0
                  ? "Add the book you are reading now, then update your page as you go. Progress feeds the analytics."
                  : "Try a different tab or clear the search."
              }
              action={
                books.length === 0 ? (
                  <Button
                    variant="accent"
                    size="sm"
                    onClick={() => {
                      setEditing(null);
                      setDialogOpen(true);
                    }}
                  >
                    <Plus className="size-3.5" /> Add your first book
                  </Button>
                ) : (
                  <Button variant="outline" size="sm" onClick={() => { setStatusFilter("all"); setQuery(""); }}>
                    Clear filters
                  </Button>
                )
              }
              className="py-12"
            />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {filtered.map((book) => (
                <BookCard
                  key={book.id}
                  book={book}
                  minutes={readingSessions
                    .filter((session) => session.bookId === book.id)
                    .reduce((sum, session) => sum + session.minutes, 0)}
                  onEdit={() => {
                    setEditing(book);
                    setDialogOpen(true);
                  }}
                  onNotes={() => setNotesBookId(book.id)}
                  onDelete={() =>
                    confirm({
                      title: `Delete “${book.title}”?`,
                      description: "The book and its notes will be removed. Logged reading sessions stay.",
                      confirmLabel: "Delete book",
                      onConfirm: async () => {
                        await deleteBook(book.id);
                        toast.success("Book deleted");
                      },
                    })
                  }
                  onProgress={async (page) => {
                    await updateBook(book.id, { currentPage: page });
                  }}
                />
              ))}
            </div>
          )}

          {books.filter((book) => book.status === "finished").length > 0 && statusFilter === "all" && (
            <p className="text-center text-[11.5px] text-muted-foreground">
              {books.filter((book) => book.status === "finished").length} finished books are in the
              “Finished” tab.
            </p>
          )}
        </div>

        <div className="space-y-4 xl:col-span-4">
          <ChartCard title="Reading rhythm" description="Minutes read over the last 30 days">
            {series.some((point) => point.minutes > 0) ? (
              <ReadingChart series={series} />
            ) : (
              <ChartEmpty
                message="No reading sessions logged"
                hint="Use the focus timer in Reading mode to track time per book."
                height={190}
              />
            )}
          </ChartCard>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-[13.5px]">Reading stats</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-[12px]">
              <StatRow label="Books in library" value={String(books.length)} />
              <StatRow label="Planned" value={String(stats.planned)} />
              <StatRow
                label="Pages remaining"
                value={String(
                  books
                    .filter((book) => book.status !== "finished")
                    .reduce((sum, book) => sum + Math.max(0, book.totalPages - book.currentPage), 0),
                )}
              />
              <StatRow
                label="Avg session"
                value={
                  readingSessions.length
                    ? formatMinutes(
                        Math.round(
                          readingSessions.reduce((sum, session) => sum + session.minutes, 0) /
                            readingSessions.length,
                        ),
                      )
                    : "—"
                }
              />
              <StatRow
                label="Last 30 days"
                value={formatMinutes(series.reduce((sum, point) => sum + point.minutes, 0))}
              />
            </CardContent>
          </Card>

          <Card className="bg-secondary/40">
            <CardContent className="space-y-1.5 px-4 py-3 text-[11.5px] leading-relaxed text-muted-foreground">
              <p className="font-medium text-foreground">Make progress count</p>
              <p>
                Update the current page each time you read. Percentage is calculated from real pages,
                and reading sessions are attributed per book.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>

      <BookDialog open={dialogOpen} onOpenChange={setDialogOpen} book={editing} />
      <BookNotesDialog
        book={notesBook}
        onOpenChange={(open) => !open && setNotesBookId(null)}
      />
      {dialog}
    </div>
  );
}

function StatRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-muted-foreground">{label}</span>
      <span className="tabular-nums font-medium">{value}</span>
    </div>
  );
}

function ReadingChart({ series }: { series: { date: string; label: string; minutes: number }[] }) {
  const mapped = series.map((point) => ({
    date: point.date,
    label: point.label,
    short: point.label,
    planned: 0,
    completed: 0,
    rate: 0,
    focusMinutes: 0,
    learningMinutes: 0,
    readingMinutes: point.minutes,
    totalMinutes: point.minutes,
  }));
  return <MinutesTrendChart data={mapped} height={190} />;
}

/* -------------------------------- book card ------------------------------- */

function BookCard({
  book,
  minutes,
  onEdit,
  onNotes,
  onDelete,
  onProgress,
}: {
  book: Book;
  minutes: number;
  onEdit: () => void;
  onNotes: () => void;
  onDelete: () => void;
  onProgress: (page: number) => Promise<void>;
}) {
  const [page, setPage] = useState(String(book.currentPage));
  useEffect(() => setPage(String(book.currentPage)), [book.currentPage]);

  const percent = pct(book.currentPage, book.totalPages);

  return (
    <Card className="group relative flex h-full flex-col overflow-hidden p-0">
      <div className="flex gap-3 p-3.5">
        <div
          className="flex h-[92px] w-[62px] shrink-0 flex-col justify-between rounded-md p-2 text-white shadow-sm"
          style={{
            background: `linear-gradient(150deg, ${book.coverColor}, ${hexToRgba(book.coverColor, 0.65)})`,
          }}
        >
          <BookOpen className="size-3.5 opacity-80" />
          <p className="line-clamp-3 text-[9px] font-medium leading-tight opacity-95">{book.title}</p>
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-1">
            <div className="min-w-0">
              <button
                type="button"
                onClick={onEdit}
                className="block truncate text-left text-[13.5px] font-semibold leading-snug transition-colors hover:text-accent"
              >
                {book.title}
              </button>
              <p className="truncate text-[11.5px] text-muted-foreground">
                {book.author || "Unknown author"}
              </p>
            </div>
            <Badge
              variant={
                book.status === "finished"
                  ? "success"
                  : book.status === "reading"
                    ? "accent"
                    : book.status === "paused"
                      ? "warning"
                      : "outline"
              }
              className="shrink-0 capitalize"
            >
              {book.status}
            </Badge>
          </div>

          <div className="mt-2.5">
            <div className="flex items-baseline justify-between text-[11px] text-muted-foreground">
              <span>
                page {book.currentPage} / {book.totalPages}
              </span>
              <span className="tabular-nums font-medium text-foreground">{percent}%</span>
            </div>
            <Progress
              value={percent}
              className="mt-1 h-1.5"
              indicatorStyle={{
                backgroundColor: percent >= 100 ? "hsl(var(--success))" : book.coverColor,
              }}
            />
          </div>

          <div className="mt-2 flex items-center gap-2.5 text-[10.5px] text-muted-foreground">
            <span className="inline-flex items-center gap-0.5">
              <Timer className="size-2.5" />
              {formatMinutes(minutes)}
            </span>
            {book.finishedAt && <span>finished {format(new Date(book.finishedAt), "MMM d")}</span>}
          </div>
        </div>
      </div>

      <div className="mt-auto flex items-center gap-1.5 border-t border-border/70 px-3 py-2">
        <div className="flex flex-1 items-center gap-1">
          <Input
            type="number"
            min={0}
            max={book.totalPages}
            value={page}
            onChange={(event) => setPage(event.target.value)}
            className="h-7 w-16 text-[12px]"
            aria-label="Current page"
          />
          <Button
            size="xs"
            variant="outline"
            onClick={async () => {
              const value = Math.min(book.totalPages, Math.max(0, Number(page) || 0));
              await onProgress(value);
              toast.success("Progress updated", {
                description: `Page ${value} of ${book.totalPages}`,
              });
            }}
          >
            Save page
          </Button>
        </div>
        <Button variant="ghost" size="icon-xs" onClick={onNotes} aria-label="Book notes">
          <StickyNote className="size-3.5" />
        </Button>
        <Button
          variant="ghost"
          size="icon-xs"
          aria-label={book.status === "reading" ? "Pause book" : "Start reading"}
          onClick={async () => {
            const { updateBook: update } = await import("@/lib/repo");
            await update(book.id, { status: book.status === "reading" ? "paused" : "reading" });
            toast.success(book.status === "reading" ? "Book paused" : "Reading started");
          }}
        >
          {book.status === "reading" ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
        </Button>
        <Button
          variant="ghost"
          size="icon-xs"
          className="text-muted-foreground hover:text-destructive"
          onClick={onDelete}
          aria-label="Delete book"
        >
          <Trash2 className="size-3.5" />
        </Button>
      </div>
    </Card>
  );
}

/* ------------------------------- book dialog ------------------------------ */

function BookDialog({
  open,
  onOpenChange,
  book,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  book: Book | null;
}) {
  const categories = useCategories();
  const form = useForm<BookFormValues>({
    resolver: zodResolver(bookSchema),
    defaultValues: {
      title: "",
      author: "",
      totalPages: 300,
      currentPage: 0,
      categoryId: null,
      notes: "",
      status: "planned",
      coverColor: CATEGORY_COLORS[1],
    },
  });

  useEffect(() => {
    if (!open) return;
    form.reset({
      title: book?.title ?? "",
      author: book?.author ?? "",
      totalPages: book?.totalPages ?? 300,
      currentPage: book?.currentPage ?? 0,
      categoryId: book?.categoryId ?? null,
      notes: book?.notes ?? "",
      status: book?.status ?? "planned",
      coverColor: book?.coverColor ?? CATEGORY_COLORS[1],
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, book?.id]);

  const onSubmit = form.handleSubmit(async (values) => {
    if (book) {
      await updateBook(book.id, values);
      toast.success("Book updated");
    } else {
      await createBook(values);
      toast.success("Book added", { description: values.title });
    }
    onOpenChange(false);
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[540px]">
        <DialogHeader>
          <DialogTitle>{book ? "Edit book" : "Add a book"}</DialogTitle>
          <DialogDescription>
            Page progress is calculated from these numbers and used in your reading analytics.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={onSubmit} className="space-y-3">
          <FieldRow label="Title" error={form.formState.errors.title?.message} required>
            <Input placeholder="e.g. Thinking, Fast and Slow" autoFocus {...form.register("title")} />
          </FieldRow>

          <FormGrid>
            <FieldRow label="Author">
              <Input placeholder="Daniel Kahneman" {...form.register("author")} />
            </FieldRow>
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
                          {category.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </FieldRow>
          </FormGrid>

          <FormGrid cols={3}>
            <FieldRow label="Total pages" error={form.formState.errors.totalPages?.message}>
              <Input type="number" min={1} {...form.register("totalPages")} />
            </FieldRow>
            <FieldRow label="Current page" error={form.formState.errors.currentPage?.message}>
              <Input type="number" min={0} {...form.register("currentPage")} />
            </FieldRow>
            <FieldRow label="Status">
              <Controller
                control={form.control}
                name="status"
                render={({ field }) => (
                  <Select value={field.value ?? "planned"} onValueChange={field.onChange}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="planned">Planned</SelectItem>
                      <SelectItem value="reading">Reading</SelectItem>
                      <SelectItem value="paused">Paused</SelectItem>
                      <SelectItem value="finished">Finished</SelectItem>
                    </SelectContent>
                  </Select>
                )}
              />
            </FieldRow>
          </FormGrid>

          <FieldRow label="Cover color">
            <Controller
              control={form.control}
              name="coverColor"
              render={({ field }) => (
                <div className="flex flex-wrap gap-1.5">
                  {CATEGORY_COLORS.map((color) => (
                    <button
                      key={color}
                      type="button"
                      onClick={() => field.onChange(color)}
                      className={cn(
                        "size-6 rounded-md ring-offset-2 ring-offset-card transition-all",
                        field.value === color ? "ring-2 ring-foreground/50" : "hover:scale-105",
                      )}
                      style={{ backgroundColor: color }}
                      aria-label={`Cover color ${color}`}
                    />
                  ))}
                </div>
              )}
            />
          </FieldRow>

          <FieldRow label="Notes">
            <Textarea rows={2} placeholder="Why this book, expectations, key ideas…" {...form.register("notes")} />
          </FieldRow>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="accent" disabled={form.formState.isSubmitting}>
              <BookOpen className="size-4" />
              {book ? "Save book" : "Add book"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/* ----------------------------- notes dialog ----------------------------- */

function BookNotesDialog({
  book,
  onOpenChange,
}: {
  book: Book | null;
  onOpenChange: (open: boolean) => void;
}) {
  const notes = useBookNotes(book?.id);
  const [text, setText] = useState("");
  const [page, setPage] = useState("1");

  const sorted = useMemo(
    () => [...notes].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [notes],
  );

  async function addNote() {
    if (!book || !text.trim()) return;
    await addBookNote({ bookId: book.id, page: Number(page) || 0, text });
    setText("");
    toast.success("Note saved");
  }

  return (
    <Dialog open={Boolean(book)} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[540px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <NotebookPen className="size-4 text-accent" /> Notes
          </DialogTitle>
          <DialogDescription>{book?.title}</DialogDescription>
        </DialogHeader>

        <div className="flex items-end gap-2">
          <div className="w-20 shrink-0 space-y-1">
            <Label className="text-[11.5px]">Page</Label>
            <Input
              type="number"
              min={0}
              value={page}
              onChange={(event) => setPage(event.target.value)}
              className="h-8"
            />
          </div>
          <div className="flex-1 space-y-1">
            <Label className="text-[11.5px]">Note</Label>
            <Input
              value={text}
              onChange={(event) => setText(event.target.value)}
              placeholder="Key idea, quote or question…"
              className="h-8"
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  void addNote();
                }
              }}
            />
          </div>
          <Button size="sm" variant="accent" onClick={addNote} disabled={!text.trim()}>
            <Plus className="size-3.5" />
          </Button>
        </div>

        <div className="max-h-[300px] space-y-1.5 overflow-y-auto">
          {sorted.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border/80 px-3 py-6 text-center text-[12px] text-muted-foreground">
              No notes yet for this book.
            </p>
          ) : (
            sorted.map((note) => (
              <div
                key={note.id}
                className="group flex items-start gap-2 rounded-lg border border-border/70 px-2.5 py-2"
              >
                <Badge variant="outline" className="mt-0.5 shrink-0 tabular-nums">
                  p.{note.page}
                </Badge>
                <p className="min-w-0 flex-1 whitespace-pre-wrap text-[12.5px] leading-relaxed">
                  {note.text}
                </p>
                <Button
                  variant="ghost"
                  size="icon-xs"
                  className="shrink-0 opacity-0 transition-opacity group-hover:opacity-100"
                  aria-label="Delete note"
                  onClick={() => void deleteBookNote(note.id)}
                >
                  <Trash2 className="size-3" />
                </Button>
              </div>
            ))
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export { daySeries, formatMinutes };
