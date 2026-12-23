import type { Rect } from "./layout";

export type Phase = "focus" | "short" | "long";

export interface Timer extends Rect {
  id: string;
  screenId: string;
  name: string;
  mode: "pomodoro" | "countdown";
  /** All durations are in seconds. */
  durations: Record<Phase | "countdown", number>;
  repeat: boolean;
  linkedHabitId: string | null;
  phase: Phase;
  /** Focus sessions finished in the current cycle of four. */
  cycle: number;
  /** Timestamp the phase ends at while running, otherwise null. */
  endsAt: number | null;
  remainingMs: number;
}

export interface Habit {
  id: string;
  name: string;
  kind: "binary" | "count";
  target: number;
  /** 0 = Sunday. All seven days means "every day". */
  days: number[];
  createdOn: string;
  archived: boolean;
}

export interface Task {
  id: string;
  title: string;
  dueDate: string | null;
  doneOn: string | null;
}

/** date -> habit id -> value */
export type Logs = Record<string, Record<string, number>>;
/** One finished focus phase. */
export interface Session {
  id: string;
  timerId: string;
  /** The timer's name at the time, so history survives renaming or deleting it. */
  timerName: string;
  /** Timestamp in milliseconds. */
  endedAt: number;
  minutes: number;
}

/** date -> focus minutes */
export type FocusLog = Record<string, number>;

export const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];
export const PHASE_LABEL: Record<Phase, string> = {
  focus: "Focus",
  short: "Short break",
  long: "Long break",
};

// ---------- dates (local time, so days end at local midnight) ----------

export function dateKey(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function parseKey(key: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(key: string, n: number): string {
  const d = parseKey(key);
  d.setDate(d.getDate() + n);
  return dateKey(d);
}

export function shortDate(key: string): string {
  return parseKey(key).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

// ---------- timers ----------

export function durationMs(t: Timer): number {
  return (t.mode === "countdown" ? t.durations.countdown : t.durations[t.phase]) * 1000;
}

export function remaining(t: Timer, now: number): number {
  if (t.endsAt === null) return t.remainingMs;
  // The display clock can lag the click that started the timer, so cap at the starting value.
  return Math.min(t.remainingMs, Math.max(0, t.endsAt - now));
}

export function toggle(t: Timer, now: number): Timer {
  return t.endsAt === null
    ? { ...t, endsAt: now + t.remainingMs }
    : { ...t, endsAt: null, remainingMs: remaining(t, now) };
}

export function reset(t: Timer): Timer {
  return { ...t, endsAt: null, remainingMs: durationMs(t) };
}

/** Next state of a timer whose `endsAt` has passed. */
export function finish(t: Timer, now: number): Timer {
  if (t.mode === "countdown") {
    if (!t.repeat || t.endsAt === null) return reset(t);
    const step = durationMs(t);
    // Stay on the original schedule even if several repeats were missed.
    const missed = Math.floor((now - t.endsAt) / step) + 1;
    return { ...t, endsAt: t.endsAt + missed * step, remainingMs: step };
  }
  if (t.phase === "focus") {
    const cycle = t.cycle + 1;
    return reset({ ...t, cycle, phase: cycle >= 4 ? "long" : "short" });
  }
  return reset({ ...t, cycle: t.phase === "long" ? 0 : t.cycle, phase: "focus" });
}

export function newTimer(over: Partial<Timer> = {}): Timer {
  return reset({
    id: crypto.randomUUID(),
    screenId: "main",
    name: "Pomodoro",
    mode: "pomodoro",
    col: 0,
    row: 0,
    w: 1,
    h: 1,
    durations: { focus: 25 * 60, short: 5 * 60, long: 15 * 60, countdown: 10 * 60 },
    repeat: false,
    linkedHabitId: null,
    phase: "focus",
    cycle: 0,
    endsAt: null,
    remainingMs: 0,
    ...over,
  });
}

export function hms(ms: number): string {
  const s = Math.ceil(ms / 1000);
  return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
}

// ---------- habits ----------

export function isScheduled(h: Habit, day: string): boolean {
  return !h.archived && day >= h.createdOn && h.days.includes(parseKey(day).getDay());
}

export function isDone(h: Habit, day: string, logs: Logs): boolean {
  return (logs[day]?.[h.id] ?? 0) >= h.target;
}

export function dayProgress(habits: Habit[], day: string, logs: Logs) {
  const due = habits.filter((h) => isScheduled(h, day));
  return { due: due.length, done: due.filter((h) => isDone(h, day, logs)).length };
}

export function habitStats(h: Habit, today: string, logs: Logs) {
  let run = 0;
  let best = 0;
  let due30 = 0;
  let done30 = 0;
  const from30 = addDays(today, -29);
  for (let day = h.createdOn; day <= today; day = addDays(day, 1)) {
    if (!isScheduled(h, day)) continue;
    const done = isDone(h, day, logs);
    if (day === today && !done) continue; // today isn't missed until it's over
    run = done ? run + 1 : 0;
    best = Math.max(best, run);
    if (day >= from30) {
      due30++;
      if (done) done30++;
    }
  }
  return { current: run, best, rate: due30 ? Math.round((done30 / due30) * 100) : null };
}

// ---------- focus history ----------

export function minutesByDay(sessions: Session[]): FocusLog {
  const log: FocusLog = {};
  for (const s of sessions) {
    const day = dateKey(new Date(s.endedAt));
    log[day] = (log[day] ?? 0) + s.minutes;
  }
  return log;
}

// ---------- first visit ----------

export function firstTimers(): Timer[] {
  const durations = { focus: 25 * 60, short: 5 * 60, long: 15 * 60 };
  return [
    newTimer({
      name: "Ultradian Cycle",
      mode: "countdown",
      durations: { ...durations, countdown: 90 * 60 },
    }),
    newTimer({
      name: "Hourly Stand",
      col: 1,
      mode: "countdown",
      repeat: true,
      durations: { ...durations, countdown: 50 * 60 },
    }),
    newTimer({
      col: 2,
      h: 2,
      durations: { ...durations, focus: 21 * 60, countdown: 10 * 60 },
    }),
  ];
}
