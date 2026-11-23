import JSZip from "jszip";
import { db, DEFAULT_SETTINGS, CATEGORY_PRESETS } from "./db";
import type {
  Achievement,
  Book,
  BookNote,
  Category,
  Goal,
  JournalEntry,
  LearningTopic,
  Session,
  Settings,
  Task,
} from "./types";

export const BACKUP_VERSION = 1;

export interface BackupPayload {
  app: "ASCEND";
  version: number;
  exportedAt: string;
  data: {
    categories: Category[];
    goals: Goal[];
    tasks: Task[];
    sessions: Session[];
    books: Book[];
    bookNotes: BookNote[];
    topics: LearningTopic[];
    achievements: Achievement[];
    journal: JournalEntry[];
    settings: Settings[];
  };
}

export async function collectBackup(): Promise<BackupPayload> {
  const [categories, goals, tasks, sessions, books, bookNotes, topics, achievements, journal, settings] =
    await Promise.all([
      db.categories.toArray(),
      db.goals.toArray(),
      db.tasks.toArray(),
      db.sessions.toArray(),
      db.books.toArray(),
      db.bookNotes.toArray(),
      db.topics.toArray(),
      db.achievements.toArray(),
      db.journal.toArray(),
      db.settings.toArray(),
    ]);
  return {
    app: "ASCEND",
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    data: {
      categories,
      goals,
      tasks,
      sessions,
      books,
      bookNotes,
      topics,
      achievements,
      journal,
      settings: settings.length ? settings : [DEFAULT_SETTINGS],
    },
  };
}

export interface BackupSummary {
  categories: number;
  goals: number;
  tasks: number;
  sessions: number;
  books: number;
  topics: number;
  achievements: number;
  journal: number;
  minutes: number;
}

export function summarize(payload: BackupPayload): BackupSummary {
  const d = payload.data;
  return {
    categories: d.categories?.length ?? 0,
    goals: d.goals?.length ?? 0,
    tasks: d.tasks?.length ?? 0,
    sessions: d.sessions?.length ?? 0,
    books: d.books?.length ?? 0,
    topics: d.topics?.length ?? 0,
    achievements: d.achievements?.length ?? 0,
    journal: d.journal?.length ?? 0,
    minutes: (d.sessions ?? []).reduce((sum, s) => sum + (s.minutes || 0), 0),
  };
}

const TABLES = [
  "categories",
  "goals",
  "tasks",
  "sessions",
  "books",
  "bookNotes",
  "topics",
  "achievements",
  "journal",
  "settings",
] as const;

/**
 * Validates the shape of a backup payload. Anything unexpected is rejected so a
 * malformed file can never wipe existing data.
 */
export function validateBackup(candidate: unknown): { ok: true; payload: BackupPayload } | { ok: false; error: string } {
  if (!candidate || typeof candidate !== "object") {
    return { ok: false, error: "The file is not a valid JSON object." };
  }
  const payload = candidate as Partial<BackupPayload>;
  if (payload.app !== "ASCEND") {
    return { ok: false, error: "This file was not created by ASCEND." };
  }
  if (!payload.data || typeof payload.data !== "object") {
    return { ok: false, error: "The backup is missing its data section." };
  }
  for (const table of TABLES) {
    const value = (payload.data as Record<string, unknown>)[table];
    if (table === "settings") continue;
    if (value !== undefined && !Array.isArray(value)) {
      return { ok: false, error: `“${table}” should be a list.` };
    }
  }
  const normalized: BackupPayload = {
    app: "ASCEND",
    version: payload.version ?? BACKUP_VERSION,
    exportedAt: payload.exportedAt ?? new Date().toISOString(),
    data: {
      categories: payload.data.categories ?? [],
      goals: payload.data.goals ?? [],
      tasks: payload.data.tasks ?? [],
      sessions: payload.data.sessions ?? [],
      books: payload.data.books ?? [],
      bookNotes: payload.data.bookNotes ?? [],
      topics: payload.data.topics ?? [],
      achievements: payload.data.achievements ?? [],
      journal: payload.data.journal ?? [],
      settings: payload.data.settings ?? [DEFAULT_SETTINGS],
    },
  };
  return { ok: true, payload: normalized };
}

/** Restores a validated payload. `merge` keeps existing rows, otherwise a full replace happens. */
export async function restoreBackup(
  payload: BackupPayload,
  mode: "replace" | "merge" = "replace",
): Promise<void> {
  const data = payload.data;
  await db.transaction(
    "rw",
    [
      db.categories,
      db.goals,
      db.tasks,
      db.sessions,
      db.books,
      db.bookNotes,
      db.topics,
      db.achievements,
      db.journal,
      db.settings,
    ],
    async () => {
      if (mode === "replace") {
        await Promise.all([
          db.categories.clear(),
          db.goals.clear(),
          db.tasks.clear(),
          db.sessions.clear(),
          db.books.clear(),
          db.bookNotes.clear(),
          db.topics.clear(),
          db.achievements.clear(),
          db.journal.clear(),
          db.settings.clear(),
        ]);
      }
      await db.categories.bulkPut(data.categories ?? []);
      await db.goals.bulkPut(data.goals ?? []);
      await db.tasks.bulkPut(data.tasks ?? []);
      await db.sessions.bulkPut(data.sessions ?? []);
      await db.books.bulkPut(data.books ?? []);
      await db.bookNotes.bulkPut(data.bookNotes ?? []);
      await db.topics.bulkPut(data.topics ?? []);
      await db.achievements.bulkPut(data.achievements ?? []);
      await db.journal.bulkPut(data.journal ?? []);
      const settings = (data.settings ?? []).find((row) => row.id === "app") ?? DEFAULT_SETTINGS;
      await db.settings.put({ ...DEFAULT_SETTINGS, ...settings, id: "app" });
    },
  );
}

/** Wipes every table — used by "reset all data". */
export async function resetAllData(): Promise<void> {
  await db.transaction(
    "rw",
    [
      db.categories,
      db.goals,
      db.tasks,
      db.sessions,
      db.books,
      db.bookNotes,
      db.topics,
      db.achievements,
      db.journal,
      db.settings,
    ],
    async () => {
      await Promise.all([
        db.categories.clear(),
        db.goals.clear(),
        db.tasks.clear(),
        db.sessions.clear(),
        db.books.clear(),
        db.bookNotes.clear(),
        db.topics.clear(),
        db.achievements.clear(),
        db.journal.clear(),
        db.settings.clear(),
      ]);
      await db.settings.put(DEFAULT_SETTINGS);
    },
  );
  try {
    localStorage.removeItem("ascend-seeded-v1");
  } catch {
    /* ignore */
  }
  // bring back the starter categories so the app is usable straight away
  await db.categories.bulkAdd(
    CATEGORY_PRESETS.map((preset) => ({
      id: `cat_default_${preset.name.toLowerCase().replace(/\s+/g, "_")}`,
      ...preset,
      createdAt: new Date().toISOString(),
    })),
  );
}

function stamp(): string {
  const now = new Date();
  const pad = (n: number) => n.toString().padStart(2, "0");
  return `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(
    now.getMinutes(),
  )}`;
}

export async function exportJsonFile(): Promise<{ filename: string; payload: BackupPayload }> {
  const payload = await collectBackup();
  return { filename: `ascend-backup-${stamp()}.json`, payload };
}

/** Zip contains a full JSON export plus human-readable CSV reports. */
export async function exportZipBlob(): Promise<{ filename: string; blob: Blob }> {
  const payload = await collectBackup();
  const zip = new JSZip();
  zip.file("ascend-data.json", JSON.stringify(payload, null, 2));

  const csvEscape = (value: unknown) => {
    const str = value === null || value === undefined ? "" : String(value);
    return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
  };
  const toCsv = (rows: Record<string, unknown>[]) => {
    if (!rows.length) return "";
    const headers = Object.keys(rows[0]);
    return [
      headers.join(","),
      ...rows.map((row) => headers.map((header) => csvEscape(row[header])).join(",")),
    ].join("\n");
  };

  zip.file(
    "tasks.csv",
    toCsv(
      payload.data.tasks.map((t) => ({
        id: t.id,
        title: t.title,
        date: t.date,
        done: t.done,
        priority: t.priority,
        estimateMinutes: t.estimateMinutes,
        goalId: t.goalId ?? "",
        categoryId: t.categoryId ?? "",
      })),
    ),
  );
  zip.file(
    "sessions.csv",
    toCsv(
      payload.data.sessions.map((s) => ({
        id: s.id,
        date: s.date,
        kind: s.kind,
        title: s.title,
        minutes: s.minutes,
        result: s.result,
      })),
    ),
  );
  zip.file(
    "goals.csv",
    toCsv(
      payload.data.goals.map((g) => ({
        id: g.id,
        title: g.title,
        horizon: g.horizon,
        periodKey: g.periodKey,
        status: g.status,
        progress: g.progress,
        targetValue: g.targetValue,
        currentValue: g.currentValue,
        deadline: g.deadline,
      })),
    ),
  );
  zip.file(
    "books.csv",
    toCsv(
      payload.data.books.map((b) => ({
        id: b.id,
        title: b.title,
        author: b.author,
        totalPages: b.totalPages,
        currentPage: b.currentPage,
        status: b.status,
      })),
    ),
  );
  zip.file(
    "topics.csv",
    toCsv(
      payload.data.topics.map((t) => ({
        id: t.id,
        title: t.title,
        progress: t.progress,
        status: t.status,
        goalText: t.goalText,
      })),
    ),
  );
  zip.file(
    "journal.csv",
    toCsv(
      payload.data.journal.map((j) => ({
        id: j.id,
        date: j.date,
        title: j.title,
        mood: j.mood,
        gratitude: j.gratitude,
      })),
    ),
  );
  zip.file(
    "README.txt",
    [
      "ASCEND backup",
      `Exported: ${payload.exportedAt}`,
      "",
      "ascend-data.json  — full backup, import it via Settings → Import.",
      "*.csv             — human readable exports of each collection.",
      "",
      "ASCEND stores data locally in your browser (IndexedDB).",
      "This archive is your portable copy.",
    ].join("\n"),
  );

  const blob = await zip.generateAsync({ type: "blob", compression: "DEFLATE" });
  return { filename: `ascend-backup-${stamp()}.zip`, blob };
}
