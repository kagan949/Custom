import Dexie, { type Table } from "dexie";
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

export class AscendDB extends Dexie {
  categories!: Table<Category, string>;
  goals!: Table<Goal, string>;
  tasks!: Table<Task, string>;
  sessions!: Table<Session, string>;
  books!: Table<Book, string>;
  bookNotes!: Table<BookNote, string>;
  topics!: Table<LearningTopic, string>;
  achievements!: Table<Achievement, string>;
  journal!: Table<JournalEntry, string>;
  settings!: Table<Settings, string>;

  constructor() {
    super("ascend-db");
    this.version(1).stores({
      categories: "id, name, createdAt",
      goals: "id, categoryId, horizon, periodKey, status, deadline, createdAt, updatedAt",
      tasks: "id, date, weekKey, goalId, categoryId, done, createdAt, updatedAt",
      sessions: "id, kind, date, bookId, topicId, startedAt",
      books: "id, status, categoryId, createdAt, updatedAt",
      bookNotes: "id, bookId, createdAt",
      topics: "id, status, categoryId, createdAt, updatedAt",
      achievements: "id, earnedAt, createdAt",
      journal: "id, date, createdAt, updatedAt",
      settings: "id",
    });

    // v2 — goals gained `manualProgress` (explicit floor) while `progress`
    // became fully derived. Backfill existing rows from their stored progress.
    this.version(2)
      .stores({})
      .upgrade(async (transaction) => {
        await transaction
          .table("goals")
          .toCollection()
          .modify((goal: { manualProgress?: number; progress?: number }) => {
            if (goal.manualProgress === undefined) {
              goal.manualProgress = goal.progress ?? 0;
            }
          });
      });
  }
}

export const db = new AscendDB();

export const DEFAULT_SETTINGS: Settings = {
  id: "app",
  userName: "",
  weekStartsOn: 1,
  dailyTaskTarget: 5,
  dailyMinutesTarget: 60,
  weeklyMinutesTarget: 420,
  yearlyGoalTarget: 12,
  workdayStart: "09:00",
  workdayEnd: "18:00",
  notifications: true,
  compactSidebar: false,
  autoCompleteGoals: true,
};

/** Default category palette used on first run and as creation presets. */
export const CATEGORY_PRESETS: { name: string; color: string; icon: string }[] = [
  { name: "Productivity", color: "#7C5CFC", icon: "Zap" },
  { name: "Learning", color: "#0EA5A5", icon: "GraduationCap" },
  { name: "Reading", color: "#F59E0B", icon: "BookOpen" },
  { name: "Career", color: "#3B82F6", icon: "Briefcase" },
  { name: "Mindfulness", color: "#EC4899", icon: "Brain" },
  { name: "Creative", color: "#8BC34A", icon: "Palette" },
];

export const CATEGORY_COLORS = [
  "#7C5CFC",
  "#0EA5A5",
  "#F59E0B",
  "#3B82F6",
  "#EC4899",
  "#8BC34A",
  "#EF4444",
  "#A855F7",
  "#14B8A6",
  "#64748B",
];

export const CATEGORY_ICONS = [
  "Zap",
  "GraduationCap",
  "BookOpen",
  "Briefcase",
  "Brain",
  "Palette",
  "Target",
  "Code",
  "Globe",
  "Heart",
  "Lightbulb",
  "Music",
  "PenLine",
  "Sparkles",
  "TrendingUp",
  "Languages",
];
