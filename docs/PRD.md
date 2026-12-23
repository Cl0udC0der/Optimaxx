# Optimaxx — Product Requirements (living document)

Status: **draft v0.2** · Last updated: 2026-12-23
What to build next is in [§10](#10-next-steps).
Visual rules live in [`design.md`](./design.md). Sketches live in [`../References/`](../References/).

## 1. Summary

A personal Pomodoro timer and habit tracker for a single user (me), reachable from any device.
After the first load, the client runs entirely on its own data and syncs changes to the server in the background.

## 2. Goals

- One place for focus timers, daily habits and a light task list.
- Works offline and stays fast. The server is a sync target, not a dependency.
- A calm, minimal, old-computer aesthetic (see `design.md`).

## 3. Non-goals (v1)

- Multiple users, sharing or social features.
- External calendar integration (Google/Outlook).
- Native apps. The PWA is enough.
- Project management features (projects, priorities, subtasks).

## 4. Platform and architecture

- **Language:** TypeScript end to end.
- **Toolchain:** Vite+ (`vp`) with pnpm. React for the UI.
- **Hosting:** Vercel. Static SPA plus Vercel Functions for the API (sync, auth).
- **Client:** local-first. All state persists in IndexedDB. Each part (timer screens, tasks, habits, habit logs, focus sessions) is stored under its own key and saved on every change (`src/state.ts`).
  - Only one tab runs at a time; a second offers "Use it here". This stops tabs overwriting each other or counting a session twice.
  - If saved data can't be read, the app shows an error and never starts empty over it. Damaged records are skipped.
  - _Not built yet: the service worker and the sync outbox._
  - Goal: an installable PWA that works fully offline after the first load.
- **Sync:** client changes are recorded in a local outbox and pushed asynchronously; the client pulls changes since a cursor.
  Not built yet. The proposed design is in §10.2; the open decisions are in §9.
- **Auth:** one password stored as a Vercel env var, which grants a long-lived session cookie lasting months. The app works offline without signing in again; only sync needs a valid session.
- **Database:** **TBD** (§9). Server persistence sits behind an interface so the choice can be made later.

## 5. Information architecture

Three pages plus a dock:

| Page       | Purpose                                     |
| ---------- | ------------------------------------------- |
| Home       | Today at a glance: tasks, habits, clock/calendar, contribution graph |
| Timer      | Independent timer tiles                     |
| Statistics | Habit and focus history                     |

### Layout

- A **2 rows × 3 columns** grid per screen, designed for desktop and landscape screens first.
- Timer tiles snap to whole blocks, from **1×1 up to 2×3** (rows × columns). Each keeps a fixed position; other tiles never move to make room or fill a gap (see 6.2).
- Phones show a single stacked column in the same order, with the dock fixed at the bottom.

### Dock

- A small bar at the bottom of every page. The four icons are always visible: small when docked, larger when the pointer nears the bottom edge or an icon has keyboard focus, then small again after a short delay. Always large on touch devices.
- Icons: **Statistics · Home · Timer · +**.
- **+** adds an element to the current page. It's a no-op on Home in v1. On the Timer page it opens a menu: timer, screen, or screen copy.

## 6. Features (v1)

### 6.1 Home (fixed layout in v1)

- Row 1: **Tasks** (1×1) · **Habits** (1×1) · **Clock + Calendar / Upcoming** (1×1).
- Row 2: **Contribution graph** (1×3).

#### Tasks

- A simple checklist. Each task has a title, an optional due date and a done checkbox.
- An add field at the top of the tile.
- Completed tasks hide after the day ends.

#### Habits

- Types: **binary** (done / not done) and **count** with a daily target (e.g. 8 glasses).
- Schedule: **every day** or **specific weekdays**.
- Streaks count only scheduled days. Unscheduled days never break a streak.
- Tap a habit to check it (binary) or add 1 (count, shown as `n/target`).
- A "manage" button opens a panel to create, edit and archive habits.

#### Clock + Calendar

- The current time, a mini month calendar, and upcoming events.
- **Upcoming events = tasks with due dates** (no external calendars in v1).

#### Contribution graph

- One year of days, GitHub-style.
- Each day is shaded by the **percentage of that day's scheduled habits completed**.
- A toggle to show focus minutes instead comes later.

### 6.2 Timer page

- **Screens:** the page holds any number of titled screens, each with its own timers and layout.
  - The title sits at the top centre. Click it to rename: Enter or clicking away saves, Esc cancels.
  - **Previous / Next** buttons at each side show the name of the screen they lead to, and loop round at the ends. The ← → keys and a sideways swipe do the same. Marks under the title show the position and jump straight to a screen.
  - Screens are added from **+** in the dock: empty, or as a copy of the current one with its timers reset. A new screen opens with its title ready to type.
  - "Delete screen" appears while renaming. It also deletes the timers, so it needs a second click. The last screen can't be deleted.
  - Changes save automatically and survive a reload, including running timers.
  - Timers keep running while another screen is open. A green mark shows which screens have one running.

- A grid of **independent timer tiles**. Several can run at once.
- Each tile has a mode:
  - **Pomodoro:** a focus / short break / long break cycle, with a long break every 4 focus sessions. Durations are per tile (default 25/5/15). Breaks don't auto-start; tap to begin the next phase.
  - **Countdown:** a single duration with an optional **repeat** setting that restarts automatically on finish.
- Tile anatomy (inspired by the Windows 11 Clock timer page): name, analog dial ring with tick marks, large `hh:mm:ss` digits, play/pause, reset. Pomodoro adds a phase label and 4 cycle dots.
- **Clicking a tile** (outside its buttons) opens its edit panel: time, name, mode, repeat, linked habit, delete.
- **Resizing** (rules live in `src/layout.ts`):
  1. Drag any edge to resize one way, or a corner for both.
  2. The tile expands once the edge passes **50%** of the next empty block, and contracts once it comes back past 50% of its last block. Minimum 1×1, maximum 2 rows × 3 columns.
  3. After a change, the edge must move back a further **10%** to reverse it, so the hint doesn't flicker.
  4. While dragging, a hint shows the resulting size and the tile itself doesn't change. Release applies it; Esc cancels.
  5. Neighbours block expansion and are never pushed. The hint stops there and turns amber.
  6. Double-clicking an edge or corner fills the empty space in that direction.
  7. There are no size buttons, and phones have no resizing (single column).
- A **focus** button fills the page with one timer. Esc or the dock exits.
- **+ → Timer** in the dock adds a new 1×1 Pomodoro tile with default settings, in the first empty block (or a new row).
- **Timing is timestamp-based**, so it stays accurate across reloads, background tabs and a closed app.
- Each phase end triggers a **notification and a sound**.
- **Habit link:** a Pomodoro tile can optionally link to a count habit; each completed focus session adds 1 to it.
- **First-load seed:**
  - Ultradian Cycle: countdown 1:30:00
  - Hourly Stand: countdown 50:00, repeat on
  - Pomodoro: 21 min focus / 5 min short break / 15 min long break

### 6.3 Statistics (v1 scope)

- For each habit: current streak, best streak, and 30-day completion rate.
- Focus minutes per day for the last 30 days.
- Anything further is **TBD**.

### 6.4 General rules

- A day ends at **local midnight**. A configurable cutoff (e.g. 4 a.m.) comes later.
- Dark theme only (GitHub Dark palette).

## 7. Data model sketch (draft)

This is the target model for syncing. The types in use today are in `src/data.ts` and `src/board.ts`; they don't have `createdAt`, `updatedAt` or `deletedAt` yet.

```ts
type ID = string; // client-generated (e.g. UUIDv7) so offline creates never collide

interface Base { id: ID; createdAt: string; updatedAt: string; deletedAt?: string }

interface Task extends Base { title: string; dueDate?: string /* YYYY-MM-DD */; doneAt?: string }

interface Habit extends Base {
  name: string;
  kind: "binary" | "count";
  target?: number;            // count habits
  schedule: { type: "daily" } | { type: "weekdays"; days: number[] /* 0=Sun */ };
  archivedAt?: string;
}

interface HabitLog extends Base { habitId: ID; date: string /* YYYY-MM-DD */; value: number }

interface Screen extends Base { title: string }

interface Timer extends Base {
  screenId: ID;
  name: string;
  mode: "pomodoro" | "countdown";
  col: number; row: number; w: number; h: number; // position and size in grid blocks
  durations: { focus?: number; short?: number; long?: number; countdown?: number }; // seconds
  repeat?: boolean;
  linkedHabitId?: ID;
  state: { status: "idle" | "running" | "paused"; phase?: "focus" | "short" | "long";
           cycle?: number; endsAt?: string; remainingMs?: number };
}

interface FocusSession extends Base { timerId: ID; timerName: string; endedAt: number; minutes: number }
```

## 8. Later (post-v1 backlog)

- Keep-on-top floating timer (Document Picture-in-Picture; Chromium only).
- Duration habits; "X times per week" and "every N days" schedules.
- Configurable day cutoff.
- External calendar integration.
- Contribution graph toggle for focus minutes.
- Passkey sign-in.
- Customisable homepage layout and widgets via **+**.
- A stopwatch timer mode.
- Optional scanline toggle (just for fun).

## 9. Open questions

§10.2 has a suggested answer for the first three.

- **Database:** which store (e.g. Postgres via the Vercel Marketplace, a KV store, or Blob-backed JSON)?
- **Sync triggers and frequency:** on change (debounced), on interval, on focus/online, or a mix?
- **Conflict resolution:** last-write-wins per record vs. per field, and how deletes propagate.
- **Statistics:** further scope beyond v1.
- **Notifications:** whether to support push when the app is fully closed, which needs a server push service.

## 10. Next steps

Order: **Home** first, because its two history problems affect real data from now on. Then refine the other tabs one by one, then syncing.
Items marked **[proposed]** are suggestions that haven't been agreed yet.

### 10.1 Home refinements

**Fix first: habit history must not change after the fact.** Until these are done, avoid archiving habits or changing their target or days.

1. **Archiving erases history.** `isScheduled` in `src/data.ts` skips archived habits on every day, so their past days vanish from the contribution graph. There's also no way to restore one.
   - **[proposed]** Replace the `archived` flag with an `archivedOn` date. The habit counts up to the day before it, and not after.
   - **[proposed]** List archived habits in the manage panel with a **Restore** button. The days in between count as unscheduled, so they don't break streaks.
2. **Editing a habit re-scores the past.** Raising water from 8 to 10 turns old 8-glass days into misses; changing the days moves old streaks.
   - **[proposed]** Keep dated versions of the target and days (`{ from, target, days }[]`). An edit applies from today, and each past day uses the version in force then.
3. Both need a migration for habits already saved, and tests that past days, streaks and the 30-day rate stay the same after archiving, restoring and editing.

**Then [proposed]:**

- Edit and delete tasks. Today a task can only be added or ticked off.
- Correct a past day, for when a habit was done but not logged (e.g. click a day in the graph).
- Show overdue tasks in the calendar tile. Only today and later are listed now.

### 10.2 Syncing [proposed]

**Goal:** the same data on phone and desktop. The app stays fully usable offline, and the server is never needed to use it. Until this exists, data lives in one browser with no backup.

**Records**
- Sync individual records, not whole lists. Storage currently saves each list as one value, so it first needs splitting into records with `updatedAt` and `deletedAt`.
- Deletes are kept as markers, so a deleted item doesn't come back from another device.
- The open screen (`activeId`) stays on each device.

**Flow**
- Every change is saved locally first, together with an entry in an outbox. The UI never waits for the network.
- **Push** sends the outbox, and entries are removed only once the server confirms them. Each change has an ID, so a retry can't apply it twice.
- **Pull** fetches everything after the last server cursor. The server assigns the cursor, so device clocks don't matter for it.

**When to sync**
- About 5 seconds after the last change, and when the app opens, regains focus or comes back online.
- Failures retry with growing delays. A small indicator shows synced, pending, offline or sign-in needed.

**Conflicts**
- Default: the latest change to a record wins.
- **Habit counts** are the exception: two devices each adding 1 must give 2. Sync the +1/−1 changes, not the total.
- **Finished focus sessions** can be recorded by two devices for the same running timer. Build the session ID from the timer ID and its end time, so both create the same record. The linked habit's +1 needs the same treatment.
- **Timer layouts** changed on two devices can overlap after a merge. Move the later one to the first free gap.

**Server**
- Vercel Functions with two endpoints, push and pull, behind the storage interface from §4.
- Database suggestion: Postgres through the Vercel Marketplace. Check current options and prices before choosing.
- Sign-in as in §4: one password, checked on the server, with limited attempts and a secure, HTTP-only cookie.

**Build order**
1. Export and import a backup file. It's small, and it covers the gap until syncing works.
2. Split storage into records and migrate existing data.
3. Outbox and merge rules, tested without a server.
4. Database, endpoints and sign-in.
5. First sync for a device that already has data: merge, never replace.
6. Service worker and installable PWA.

**Decisions needed:** database, the 5-second delay, whether running timers sync live or only when idle, and which device sounds the alarm.

### 10.3 Other tabs

- **Timer [proposed]:** drag a tile to another spot, to close gaps left by resizing or deleting.
- **Statistics:** scope still to be decided (§9).
