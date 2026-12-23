import { expect, test } from "vite-plus/test";
import { minutesByDay, newTimer } from "./data";
import type { Habit, Session, Task } from "./data";
import { parseSaved } from "./state";

const habit: Habit = {
  id: "h",
  name: "Read",
  kind: "binary",
  target: 1,
  days: [1, 3],
  createdOn: "2026-12-01",
  archived: false,
};
const task: Task = { id: "t", title: "Tea", dueDate: null, doneOn: "2026-12-23" };
const session: Session = { id: "s", timerId: "x", timerName: "Focus", endedAt: 5, minutes: 21 };
const board = {
  screens: [{ id: "main", title: "Work" }],
  timers: [newTimer({ linkedHabitId: "h" })],
  activeId: "main",
};

test("good data reads back unchanged", () => {
  const saved = { board, tasks: [task], habits: [habit], logs: { "2026-12-23": { h: 1 } }, sessions: [session] };
  expect(parseSaved(new Map(Object.entries(saved)))).toEqual(saved);
});

test("a first visit gets starter timers and no made-up history", () => {
  const s = parseSaved(new Map());
  expect(s.board.timers.map((t) => t.name)).toEqual(["Ultradian Cycle", "Hourly Stand", "Pomodoro"]);
  expect([s.tasks, s.habits, s.logs, s.sessions]).toEqual([[], [], {}, []]);
});

test("damaged records are dropped without losing the rest", () => {
  const s = parseSaved(
    new Map<string, unknown>([
      ["tasks", [task, { id: "bad" }, null]],
      ["habits", [habit, { ...habit, days: [9] }]],
      ["logs", { "2026-12-23": { h: 1, x: "2" }, nonsense: { h: 1 }, "2026-12-22": 4 }],
      ["sessions", [session, { ...session, minutes: "21" }]],
    ]),
  );
  expect([s.tasks, s.habits, s.sessions]).toEqual([[task], [habit], [session]]);
  expect(s.logs).toEqual({ "2026-12-23": { h: 1 } });
});

test("a timer linked to a habit that no longer exists is unlinked", () => {
  expect(parseSaved(new Map([["board", board]])).board.timers[0].linkedHabitId).toBeNull();
});

test("focus minutes count on the local day the session ended", () => {
  const at = (h: number, d: number) => new Date(2026, 11, d, h).getTime();
  const s = (endedAt: number): Session => ({ ...session, endedAt });
  expect(minutesByDay([s(at(23, 22)), s(at(1, 23)), s(at(9, 23))])).toEqual({
    "2026-12-22": 21,
    "2026-12-23": 42,
  });
});
