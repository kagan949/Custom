import { z } from "zod";

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use a valid date");

export const taskSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(160, "Keep it under 160 characters"),
  notes: z.string().max(2000).optional().default(""),
  date: isoDate,
  goalId: z.string().nullable().optional(),
  categoryId: z.string().nullable().optional(),
  priority: z.enum(["low", "medium", "high"]),
  estimateMinutes: z.coerce.number().int().min(0, "Cannot be negative").max(1440, "Max 24h"),
});
export type TaskFormValues = z.infer<typeof taskSchema>;

export const milestoneSchema = z.object({
  id: z.string(),
  title: z.string().trim().min(1, "Describe the step"),
  done: z.boolean(),
  weight: z.coerce.number().min(0.1).max(100),
});

export const smartSchema = z.object({
  specific: z.string().max(500).optional().default(""),
  measurable: z.string().max(500).optional().default(""),
  achievable: z.string().max(500).optional().default(""),
  relevant: z.string().max(500).optional().default(""),
  timeBound: z.string().max(500).optional().default(""),
});

export const goalSchema = z
  .object({
    title: z.string().trim().min(1, "Title is required").max(160, "Keep it under 160 characters"),
    description: z.string().max(2000).optional().default(""),
    categoryId: z.string().nullable().optional(),
    horizon: z.enum(["yearly", "monthly", "weekly"]),
    periodKey: z.string().min(1, "Choose a period"),
    startDate: isoDate,
    deadline: isoDate,
    metricLabel: z.string().max(40).optional().default(""),
    targetValue: z.coerce.number().min(0).max(1_000_000),
    currentValue: z.coerce.number().min(0).max(1_000_000),
    progress: z.coerce.number().min(0).max(100),
    priority: z.enum(["low", "medium", "high"]),
    milestones: z.array(milestoneSchema).max(30).optional().default([]),
    smart: smartSchema.nullable().optional(),
    useSmart: z.boolean().optional().default(false),
  })
  .superRefine((value, ctx) => {
    if (value.deadline < value.startDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["deadline"],
        message: "Deadline must be after the start date",
      });
    }
    if (value.targetValue > 0 && value.currentValue > value.targetValue) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["currentValue"],
        message: "Current value cannot exceed the target",
      });
    }
  });
export type GoalFormValues = z.infer<typeof goalSchema>;

export const categorySchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(40, "Keep it under 40 characters"),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Pick a color"),
  icon: z.string().min(1),
});
export type CategoryFormValues = z.infer<typeof categorySchema>;

export const bookSchema = z
  .object({
    title: z.string().trim().min(1, "Title is required").max(200),
    author: z.string().trim().max(120).optional().default(""),
    totalPages: z.coerce.number().int().min(1, "At least 1 page").max(20000),
    currentPage: z.coerce.number().int().min(0).max(20000),
    categoryId: z.string().nullable().optional(),
    notes: z.string().max(4000).optional().default(""),
    status: z.enum(["planned", "reading", "finished", "paused"]).optional(),
    coverColor: z.string().optional(),
  })
  .superRefine((value, ctx) => {
    if (value.currentPage > value.totalPages) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["currentPage"],
        message: "Current page cannot exceed total pages",
      });
    }
  });
export type BookFormValues = z.infer<typeof bookSchema>;

export const topicSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(160),
  description: z.string().max(2000).optional().default(""),
  categoryId: z.string().nullable().optional(),
  goalText: z.string().max(500).optional().default(""),
  progress: z.coerce.number().min(0).max(100),
  notes: z.string().max(4000).optional().default(""),
});
export type TopicFormValues = z.infer<typeof topicSchema>;

export const sessionSchema = z.object({
  title: z.string().trim().min(1, "Add a topic or label").max(160),
  kind: z.enum(["reading", "learning", "focus", "custom", "stopwatch"]),
  minutes: z.coerce.number().int().min(1, "At least 1 minute").max(1440),
  result: z.string().max(1000).optional().default(""),
  notes: z.string().max(2000).optional().default(""),
  bookId: z.string().nullable().optional(),
  topicId: z.string().nullable().optional(),
  categoryId: z.string().nullable().optional(),
  date: isoDate,
});
export type SessionFormValues = z.infer<typeof sessionSchema>;

export const journalSchema = z.object({
  date: isoDate,
  title: z.string().trim().min(1, "Give this entry a title").max(160),
  content: z.string().max(20000).optional().default(""),
  mood: z.coerce.number().int().min(1).max(5),
  gratitude: z.string().max(1000).optional().default(""),
  tags: z.array(z.string()).optional().default([]),
});
export type JournalFormValues = z.infer<typeof journalSchema>;

export const achievementSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(120),
  description: z.string().max(600).optional().default(""),
  ruleType: z.enum(["none", "tasks", "sessions_minutes", "books", "learning_hours", "goals", "streak"]),
  threshold: z.coerce.number().int().min(1).max(1_000_000),
});
export type AchievementFormValues = z.infer<typeof achievementSchema>;

export const settingsSchema = z.object({
  userName: z.string().max(60).optional().default(""),
  dailyTaskTarget: z.coerce.number().int().min(0).max(50),
  dailyMinutesTarget: z.coerce.number().int().min(0).max(1440),
  weeklyMinutesTarget: z.coerce.number().int().min(0).max(10080),
  yearlyGoalTarget: z.coerce.number().int().min(0).max(100),
  workdayStart: z.string().regex(/^\d{2}:\d{2}$/),
  workdayEnd: z.string().regex(/^\d{2}:\d{2}$/),
  autoCompleteGoals: z.boolean(),
});
export type SettingsFormValues = z.infer<typeof settingsSchema>;
