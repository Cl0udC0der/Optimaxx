import { expect, test } from "vite-plus/test";
import { copyTimers, parseBoard } from "./board";
import { newTimer, toggle } from "./data";

const screens = [
  { id: "a", title: "Work" },
  { id: "b", title: "Home" },
];
const timer = newTimer({ screenId: "a", col: 1, w: 2 });

test("a saved board reads back the same, including a running timer", () => {
  const board = { screens, timers: [toggle(timer, 1000)], activeId: "b" };
  expect(parseBoard(JSON.stringify(board))).toEqual(board);
});

test("missing or unreadable data falls back to the defaults", () => {
  for (const bad of [null, "", "{oops", "null", "[]", '{"screens":[],"timers":[]}'])
    expect(parseBoard(bad)).toBeNull();
});

test("damaged and orphaned timers are dropped, and the active screen is repaired", () => {
  const board = {
    screens,
    timers: [timer, { ...timer, w: undefined }, { ...timer, screenId: "gone" }, 7],
    activeId: "gone",
  };
  expect(parseBoard(JSON.stringify(board))).toEqual({ screens, timers: [timer], activeId: "a" });
});

test("a copy keeps the layout but starts fresh", () => {
  const running = toggle({ ...timer, phase: "short" as const, cycle: 2 }, 1000);
  const [copy, ...rest] = copyTimers([running, newTimer({ screenId: "b" })], "a", "c");
  expect(rest).toEqual([]);
  expect(copy).toMatchObject({ screenId: "c", col: 1, w: 2, phase: "focus", cycle: 0, endsAt: null });
  expect(copy.id).not.toBe(timer.id);
});
