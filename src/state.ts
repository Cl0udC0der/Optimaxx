import { isCount, isObject, parseBoard } from "./board";
import type { Board } from "./board";
import { firstTimers } from "./data";
import type { Habit, Logs, Session, Task } from "./data";
import { readAll, write } from "./storage";

/** Everything the app saves. Each field is stored under its own name. */
export interface Saved {
  board: Board;
  tasks: Task[];
  habits: Habit[];
  logs: Logs;
  sessions: Session[];
}

/** Where timer screens lived before IndexedDB. */
const OLD_BOARD = "optimaxx.board.v1";

const isDay = (v: unknown) => typeof v === "string" && /^\d{4}-\d\d-\d\d$/.test(v);
const isText = (v: unknown) => typeof v === "string";

function isTask(v: unknown): v is Task {
  return (
    isObject(v) &&
    isText(v.id) &&
    isText(v.title) &&
    (v.dueDate === null || isDay(v.dueDate)) &&
    (v.doneOn === null || isDay(v.doneOn))
  );
}

function isHabit(v: unknown): v is Habit {
  return (
    isObject(v) &&
    isText(v.id) &&
    isText(v.name) &&
    (v.kind === "binary" || v.kind === "count") &&
    isCount(v.target, 1) &&
    Array.isArray(v.days) &&
    v.days.every((d) => isCount(d, 0) && d < 7) &&
    isDay(v.createdOn) &&
    typeof v.archived === "boolean"
  );
}

function isSession(v: unknown): v is Session {
  return (
    isObject(v) &&
    isText(v.id) &&
    isText(v.timerId) &&
    isText(v.timerName) &&
    Number.isFinite(v.endedAt) &&
    Number.isFinite(v.minutes)
  );
}

function parseLogs(v: unknown): Logs {
  const logs: Logs = {};
  if (!isObject(v)) return logs;
  for (const [day, values] of Object.entries(v)) {
    if (!isDay(day) || !isObject(values)) continue;
    logs[day] = Object.fromEntries(
      Object.entries(values).filter((e): e is [string, number] => isCount(e[1], 0)),
    );
  }
  return logs;
}

const list = <T>(v: unknown, ok: (x: unknown) => x is T): T[] =>
  Array.isArray(v) ? v.filter(ok) : [];

/** Checks stored data. Damaged records are left out, and missing parts start empty. */
export function parseSaved(raw: Map<string, unknown>): Saved {
  const habits = list(raw.get("habits"), isHabit);
  const board = parseBoard(raw.get("board")) ?? {
    screens: [{ id: "main", title: "Main" }],
    timers: firstTimers(),
    activeId: "main",
  };
  const habitIds = new Set(habits.map((h) => h.id));
  return {
    board: {
      ...board,
      timers: board.timers.map((t) =>
        t.linkedHabitId && !habitIds.has(t.linkedHabitId) ? { ...t, linkedHabitId: null } : t,
      ),
    },
    tasks: list(raw.get("tasks"), isTask),
    habits,
    logs: parseLogs(raw.get("logs")),
    sessions: list(raw.get("sessions"), isSession),
  };
}

/** Throws if the data can't be read, so the app never starts empty over saved data. */
export async function load(): Promise<Saved> {
  const raw = await readAll();
  const old = localStorage.getItem(OLD_BOARD);
  if (old !== null) {
    let board: Board | null = null;
    try {
      board = parseBoard(JSON.parse(old));
    } catch {
      // Unreadable, so there's nothing to bring over.
    }
    if (board && !raw.has("board")) {
      await write("board", board);
      raw.set("board", board);
    }
    localStorage.removeItem(OLD_BOARD);
  }
  return parseSaved(raw);
}

export const save = <K extends keyof Saved>(key: K, value: Saved[K]) => write(key, value);
