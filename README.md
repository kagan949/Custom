# ASCEND — Personal Growth System

ASCEND is a full **web application** (not a mobile or desktop app) for planning and tracking
personal development across four time horizons — **year, month, week, day** — with a working focus
timer, a reading library, learning topics, real analytics and a private journal.

Everything runs in the browser. There is **no registration, no login and no email**. All data is
stored locally in **IndexedDB**, so it survives page reloads but stays on the device it was created
on.

---

## Tech stack

| Area | Choice |
| --- | --- |
| Framework | Next.js 15 (App Router) |
| Language | TypeScript (strict) |
| UI runtime | React 19 |
| Styling | Tailwind CSS v4 |
| Components | shadcn/ui-style primitives on Radix UI |
| Icons | Lucide |
| Charts | Recharts |
| State | Zustand (UI, theme, timer) |
| Persistence | Dexie.js / IndexedDB (live queries via dexie-react-hooks) |
| Dates | date-fns |
| Animation | Motion |
| Forms | React Hook Form + Zod |
| Toasts | Sonner |
| Backups | JSON / ZIP (JSZip) + optional Vercel Blob snapshots |

---

## Quick start

```bash
npm install
npm run dev          # http://localhost:3000
```

### Verification commands

```bash
npm run lint          # ESLint (next/core-web-vitals + next/typescript)
npm run typecheck     # tsc --noEmit
npm run test:data     # data layer + analytics + backup round-trip (52 checks)
npm run test:timer    # focus-timer state machine (presets, pause, phases, stopwatch)
npm run test:render   # server-renders every view and chart component (27 checks)
npm run test          # all three suites
npm run build         # production build
npm run check         # typecheck + lint + all tests + build, in one go
```

`test:data` runs against `fake-indexeddb`, so it exercises the exact repository, analytics and
backup code the UI uses — without a browser. `test:render` renders each page-level view and chart
with `react-dom/server`, so a crashing component fails the suite instead of only showing up at
runtime.

---

## Pages

| Route | Purpose |
| --- | --- |
| `/` | Dashboard — today's tasks, main goals, weekly/monthly/yearly progress, learning & reading time, recent achievements, growth chart, quick capture |
| `/goals` | All goals with measurable results, stages, SMART criteria; categories manager |
| `/yearly-plan` | Year view: month-by-month output, yearly goals, activity heat map |
| `/monthly-plan` | Month view: daily rhythm, open tasks, weeks breakdown, time by category |
| `/weekly-plan` | Week view: day-by-day load, weekly goals, planned vs actual |
| `/daily-tasks` | Day view: priorities, carry-over, sessions, day score |
| `/calendar` | Month/week calendar with real activity intensity and per-day detail |
| `/achievements` | Manual badges + automatic thresholds unlocked by real activity |
| `/focus` | Pomodoro 25/5, 50/10, 90/15, reading, learning, custom timer and stopwatch |
| `/reading` | Library: pages, percentage, per-book time, page-level notes |
| `/learning` | Unlimited learning topics with goals, progress, resources, results |
| `/analytics` | Task/learning/reading dynamics, goal progress, time distribution, plan vs actual, heat map, week/month/year reports |
| `/journal` | Private entries with mood, reflections and gratitude |
| `/settings` | Preferences, themes, categories, export/import, reset, cloud snapshot |

API routes: `GET /api/health`, and `/api/backup` (GET/POST/DELETE) for the optional cloud snapshot.

---

## How the system works

### Data model (IndexedDB — database `ascend-db`)

`categories`, `goals`, `tasks`, `sessions`, `books`, `bookNotes`, `topics`, `achievements`,
`journal`, `settings`.

* **Goals** carry a horizon (`yearly` / `monthly` / `weekly`), a period key (`2026`, `2026-03`,
  `2026-W48`), dates, an optional measurable metric (`targetValue` / `currentValue`), weighted
  **stages**, optional **SMART** answers and priority.
* **Goal progress is derived, never invented**:
  * one signal from weighted stages, one from the metric, one from linked tasks;
  * the progress shown is the average of the available signals;
  * a percentage you type manually acts as a **floor**, it can never drag progress down;
  * a goal auto-completes when every signal is complete and `autoCompleteGoals` is on.
* **Tasks** live on a specific day, can be linked to a goal and a category, and carry a priority and
  an estimated duration. Completing a linked task recomputes the goal immediately.
* **Sessions** are what the focus timer writes (kind, topic, minutes, result, notes, date). All
  time-based analytics (learning, reading, focus, distribution, plan vs actual) read from here.
* **Achievements** with a rule (`tasks`, `sessions_minutes`, `books`, `learning_hours`, `goals`,
  `streak`) unlock automatically after tasks/sessions/books change — evaluated from real counts.

### Analytics

Nothing on `/analytics` is static. Values are computed from the stored rows:

* task dynamics (day / week / month buckets) — completed vs planned;
* learning and reading dynamics — minutes from sessions with the matching `kind`;
* yearly goal progress — the same derived progress rule as the cards;
* time distribution by category — real session minutes, with completed-task estimates only as a
  fallback when a category has no sessions;
* plan vs actual — estimated task minutes against tracked session minutes per week;
* activity heat map — completed tasks + tracked minutes per day, last 371 days;
* reports — current period vs the preceding one, for week, month and year (tasks, rates, focus /
  learning / reading minutes, sessions, goals, books, topics, achievements, journal, streak,
  average minutes per active day, top category).

---

## Focus timer

* Modes: **Focus** (with 25/5, 50/10, 90/15 presets), **Reading** (30 min), **Learning** (45 min),
  **Custom** (1–600 min) and **Stopwatch** (count-up, manual stop & log).
* Drift-free countdown — the remaining time is derived from an absolute end timestamp, so it stays
  accurate when the tab is throttled.
* Completing a work interval logs a session (topic, category, book/topic link, result, notes) and
  starts the break; optional auto-start of breaks and an audible chime.
* Manual logging is available for sessions you tracked elsewhere.
* Timer preferences persist via Zustand; the session history table lists everything with a
  confirmation dialog before deletion.

---

## Reading & learning

**Reading** — add books with author, total/current page, cover colour, status and notes. Percentage
is pages-based. Update the current page inline; the book auto-finishes at the last page. Page-level
notes per book. Reading sessions from the timer are attributed per book.

**Learning** — create any number of topics, each with category, learning goal, description, notes,
external resources and a progress slider. Completed topics are archived into the "Completed" tab.
Learning sessions drive the hours and category charts.

---

## Data, backups and privacy

* Stored only in the current browser's IndexedDB — **not synced automatically between devices**.
* Clearing site data, using incognito, or switching browsers loses the local workspace.
* **Export JSON** — complete dataset.
* **Backup ZIP** — `ascend-data.json` plus human-readable CSVs (`tasks`, `sessions`, `goals`,
  `books`, `topics`, `journal`) and a README.
* **Import** — validated before touching anything; choose *replace* or *merge*.
* **Reset** — requires explicit confirmation and erases everything in this browser.
* **Optional cloud snapshot** — see below.

### Optional: cloud snapshots via Vercel Blob

The app is fully functional without it. To enable manual cross-device snapshots:

1. In Vercel, open **Storage → Create → Blob** for the project.
2. The integration sets `BLOB_READ_WRITE_TOKEN` in the project environment.
3. Redeploy. Settings → *Cloud backup* now allows **Push snapshot**, **Pull snapshot** (which goes
   through the same validated import flow) and **Delete snapshot**.

Locally, add `BLOB_READ_WRITE_TOKEN=...` to `.env.local` if you want to test it.
Without the token, `/api/backup` reports `configured: false` and the UI explains how to enable it.

> Note: a snapshot is a single shared file for the deployment. It is intended for a personal
> deployment — it is not per-user storage and has no authentication, so do not push sensitive notes to
> a public deployment.

---

## Live deployment

**Production URL: <https://ascend-horihito.vercel.app>**

| | |
| --- | --- |
| Vercel project | `ascend` (`prj_7RTL9H3dH9p6MIll5VjT5Om95rry`, team Horihito) |
| Production branch | `arena/75a84ed5-custom` (this branch carries the app; `main` still holds the original README) |
| Build | Next.js preset, `npm run build`, region `iad1` |
| Health probe | `/api/health` |

Pushing to the production branch does **not** auto-deploy yet: the Vercel project is not linked to
GitHub (`gitProviderOptions.createDeployments` is `disabled`). To enable continuous deployment on
every push, open Vercel → project **ascend** → *Settings → Git* and connect the repository, or
re-import it from <https://vercel.com/new>. Until then, redeploy manually from the Vercel dashboard
(*Deployments → ⋯ → Redeploy*) or with the Vercel API.

## Deployment on Vercel

**Option A — dashboard**

1. Push the repository to GitHub.
2. In Vercel, **Add New → Project** and import the repo.
3. Framework preset: **Next.js** (auto-detected). Build command `next build`, output `.next`.
4. Deploy. No environment variables are required for the core app.

**Option B — CLI**

```bash
npm i -g vercel
vercel            # preview deployment
vercel --prod     # production deployment
```

The project builds with `npm run build` and is a standard Next.js app — no static export, no
`output: export`, no PWA requirement.

---

## Project structure

```
src/
├─ app/
│  ├─ layout.tsx                 # theme bootstrap + app shell
│  ├─ page.tsx                   # dashboard
│  ├─ goals | yearly-plan | monthly-plan | weekly-plan | daily-tasks
│  ├─ calendar | achievements | focus | reading | learning | analytics | journal | settings
│  ├─ api/health/route.ts        # deployment health probe
│  ├─ api/backup/route.ts        # optional Vercel Blob snapshots
│  ├─ error.tsx | not-found.tsx | loading.tsx
│  └─ globals.css                # design tokens, light + dark
├─ components/
│  ├─ ui/                        # shadcn-style primitives
│  ├─ layout/                    # sidebar, topbar, command palette, app shell
│  ├─ charts/                    # palette, tooltips, heat map, all Recharts wrappers
│  ├─ forms/                     # task, goal, category, quick-add, validation-bound forms
│  ├─ shared/                    # page header, stat cards, task rows, goal cards, confirm dialog
│  ├─ dashboard | plan | calendar | focus | reading | learning | achievements | analytics
│  │  | journal | settings        # page-level views
├─ hooks/use-data.ts             # live IndexedDB queries
├─ lib/
│  ├─ db.ts                      # Dexie schema + defaults
│  ├─ types.ts                   # domain model
│  ├─ repo.ts                    # all mutations + derived progress + achievements
│  ├─ analytics.ts               # every aggregation used by the charts and reports
│  ├─ dates.ts                   # period keys, ISO weeks, ranges, grids
│  ├─ backup.ts                  # collect / validate / restore / reset / ZIP
│  ├─ cloud.ts                   # client for /api/backup
│  └─ validation.ts              # Zod schemas
├─ store/                        # Zustand: ui, timer, theme
└─ scripts/test-*.ts             # headless data + timer tests
```

---

## Design notes

* Premium minimalism: quiet surfaces, tabular numerals, one accent colour, thin borders, restrained
  shadows.
* Full light/dark themes (light is warm off-white, dark is true charcoal), applied before first paint
  by an inline script so there is no flash.
* Responsive from mobile to desktop: collapsible desktop sidebar, slide-over mobile navigation,
  horizontally scrollable calendars and week strips, stacked cards on small screens.
* Motion is used sparingly — page headers, card hover lifts, the active navigation pill via shared
  layout animation.
* Keyboard: `⌘K` / `Ctrl+K` command palette (pages, goals, tasks, books, actions), full tab/enter
  navigation on forms and menus.

---

## Scope guardrails

Deliberately **not** included: sports or training goals, subscriptions, registration, authentication,
accounts, email capture, and any installable app/PWA mode. ASCEND is a website you open by link.
