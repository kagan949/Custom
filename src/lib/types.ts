/**
 * Domain model for ASCEND.
 * Everything is stored locally in IndexedDB (see src/lib/db.ts).
 */

export type ID = string;

export type GoalHorizon = "yearly" | "monthly" | "weekly";

export type GoalStatus = "active" | "completed" | "paused" | "archived";

export type TaskPriority = "low" | "medium" | "high";

export type SessionKind = "reading" | "learning" | "focus" | "custom" | "stopwatch";

export interface Category {
  id: ID;
  name: string;
  color: string; // hex
  icon: string; // lucide icon name
  createdAt: string; // ISO
}

export interface Milestone {
  id: ID;
  title: string;
  done: boolean;
  /** optional measurable contribution, 0 when not used */
  weight: number;
}

export interface SmartGoal {
  specific: string;
  measurable: string;
  achievable: string;
  relevant: string;
  timeBound: string;
}

export interface Goal {
  id: ID;
  title: string;
  description: string;
  categoryId: ID | null;
  horizon: GoalHorizon;
  /** period key: yearly -> "2026", monthly -> "2026-03", weekly -> ISO week "2026-W12" */
  periodKey: string;
  startDate: string; // yyyy-MM-dd
  deadline: string; // yyyy-MM-dd
  metricLabel: string; // e.g. "books", "km", "hours"
  targetValue: number;
  currentValue: number;
  /** 0..100 derived progress, recalculated from stages, metric and tasks */
  progress: number;
  /**
   * User-asserted progress floor (0 = none). Only set when the user explicitly
   * types a percentage; computed signals still move the goal forward.
   */
  manualProgress?: number;
  milestones: Milestone[];
  smart: SmartGoal | null;
  priority: TaskPriority;
  status: GoalStatus;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
}

export interface Task {
  id: ID;
  title: string;
  notes: string;
  date: string; // yyyy-MM-dd — the day the task is planned for
  goalId: ID | null;
  categoryId: ID | null;
  priority: TaskPriority;
  estimateMinutes: number;
  done: boolean;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
  /** Optional link to weekly plan focus */
  weekKey: string; // e.g. "2026-W12"
}

export interface Session {
  id: ID;
  kind: SessionKind;
  title: string; // topic / label
  minutes: number;
  categoryId: ID | null;
  /** for reading sessions */
  bookId: ID | null;
  /** for learning sessions */
  topicId: ID | null;
  /** custom timer mode */
  preset: string | null; // "25/5", "50/10", "90/15", "custom"
  result: string;
  notes: string;
  date: string; // yyyy-MM-dd
  startedAt: string;
  endedAt: string;
}

export interface Book {
  id: ID;
  title: string;
  author: string;
  totalPages: number;
  currentPage: number;
  categoryId: ID | null;
  status: "planned" | "reading" | "finished" | "paused";
  notes: string;
  startedAt: string | null;
  finishedAt: string | null;
  createdAt: string;
  updatedAt: string;
  coverColor: string;
}

export interface BookNote {
  id: ID;
  bookId: ID;
  page: number;
  text: string;
  createdAt: string;
}

export interface LearningTopic {
  id: ID;
  title: string;
  description: string;
  categoryId: ID | null;
  goalText: string;
  progress: number; // 0..100
  status: "active" | "completed" | "paused";
  notes: string;
  resources: { id: ID; label: string; url: string }[];
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
}

export interface Achievement {
  id: ID;
  title: string;
  description: string;
  /** optional rule that unlocks automatically */
  rule: AchievementRule | null;
  earnedAt: string | null; // ISO date-time
  createdAt: string;
}

export interface AchievementRule {
  type: "tasks" | "sessions_minutes" | "books" | "learning_hours" | "goals" | "streak";
  threshold: number;
}

export interface JournalEntry {
  id: ID;
  date: string; // yyyy-MM-dd
  title: string;
  content: string;
  mood: 1 | 2 | 3 | 4 | 5;
  tags: string[]; // category ids or free tags
  gratitude: string;
  createdAt: string;
  updatedAt: string;
}

export interface Settings {
  /** singleton row, id = "app" */
  id: "app";
  userName: string;
  weekStartsOn: 0 | 1;
  dailyTaskTarget: number;
  dailyMinutesTarget: number;
  weeklyMinutesTarget: number;
  yearlyGoalTarget: number;
  workdayStart: string; // "09:00"
  workdayEnd: string; // "18:00"
  notifications: boolean;
  compactSidebar: boolean;
  /** auto-complete goals whose progress reaches 100 */
  autoCompleteGoals: boolean;
}

export interface AppMeta {
  id: "meta";
  value: string;
}
