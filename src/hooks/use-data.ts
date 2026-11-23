"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { db, DEFAULT_SETTINGS } from "@/lib/db";
import type { AnalyticsData } from "@/lib/analytics";
import type { BookNote, Category } from "@/lib/types";

export function useCategories(): Category[] {
  return useLiveQuery(() => db.categories.orderBy("createdAt").toArray(), [], []) ?? [];
}

export function useGoals() {
  return useLiveQuery(() => db.goals.toArray(), [], []) ?? [];
}

export function useTasks() {
  return useLiveQuery(() => db.tasks.toArray(), [], []) ?? [];
}

export function useSessions() {
  return useLiveQuery(() => db.sessions.toArray(), [], []) ?? [];
}

export function useBooks() {
  return useLiveQuery(() => db.books.toArray(), [], []) ?? [];
}

export function useBookNotes(bookId?: string | null) {
  return (
    useLiveQuery<BookNote[]>(
      () =>
        bookId
          ? db.bookNotes.where("bookId").equals(bookId).toArray()
          : Promise.resolve<BookNote[]>([]),
      [bookId],
    ) ?? []
  );
}

export function useTopics() {
  return useLiveQuery(() => db.topics.toArray(), [], []) ?? [];
}

export function useAchievements() {
  return useLiveQuery(() => db.achievements.toArray(), [], []) ?? [];
}

export function useJournal() {
  return useLiveQuery(() => db.journal.orderBy("date").reverse().toArray(), [], []) ?? [];
}

export function useSettings() {
  return (
    useLiveQuery(async () => {
      const row = await db.settings.get("app");
      return row ? { ...DEFAULT_SETTINGS, ...row } : DEFAULT_SETTINGS;
    }, [], DEFAULT_SETTINGS) ?? DEFAULT_SETTINGS
  );
}

/** Dashboard-ready snapshot of the whole local dataset. */
export function useAnalyticsData(): AnalyticsData & { ready: boolean } {
  const data = useLiveQuery(async () => {
    const [tasks, sessions, goals, books, topics, achievements, journal, categories] =
      await Promise.all([
        db.tasks.toArray(),
        db.sessions.toArray(),
        db.goals.toArray(),
        db.books.toArray(),
        db.topics.toArray(),
        db.achievements.toArray(),
        db.journal.toArray(),
        db.categories.toArray(),
      ]);
    return { tasks, sessions, goals, books, topics, achievements, journal, categories };
  }, []);

  return {
    tasks: data?.tasks ?? [],
    sessions: data?.sessions ?? [],
    goals: data?.goals ?? [],
    books: data?.books ?? [],
    topics: data?.topics ?? [],
    achievements: data?.achievements ?? [],
    journal: data?.journal ?? [],
    categories: data?.categories ?? [],
    ready: data !== undefined,
  };
}
