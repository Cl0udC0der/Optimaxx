import { reset } from "./data";
import type { Timer } from "./data";

/** A saved, titled layout of timers. Each timer belongs to one screen. */
export interface Screen {
  id: string;
  title: string;
}

/** Everything the timer page saves. */
export interface Board {
  screens: Screen[];
  timers: Timer[];
  activeId: string;
}

export const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;
export const isCount = (v: unknown, min: number): v is number => Number.isInteger(v) && (v as number) >= min;

function isScreen(v: unknown): v is Screen {
  return isObject(v) && typeof v.id === "string" && typeof v.title === "string";
}

function isTimer(v: unknown): v is Timer {
  if (!isObject(v) || !isObject(v.durations)) return false;
  const d = v.durations;
  return (
    [v.id, v.screenId, v.name].every((s) => typeof s === "string") &&
    (v.mode === "pomodoro" || v.mode === "countdown") &&
    ["focus", "short", "long"].includes(v.phase as string) &&
    [v.col, v.row, v.cycle].every((n) => isCount(n, 0)) &&
    [v.w, v.h, d.focus, d.short, d.long, d.countdown].every((n) => isCount(n, 1)) &&
    Number.isFinite(v.remainingMs) &&
    (v.endsAt === null || Number.isFinite(v.endsAt))
  );
}

/** Damaged timers are dropped, so bad data can't blank the page. Null if there's no usable screen. */
export function parseBoard(raw: unknown): Board | null {
  if (!isObject(raw) || !Array.isArray(raw.screens) || !Array.isArray(raw.timers)) return null;
  const screens = raw.screens.filter(isScreen);
  if (screens.length === 0) return null;
  const ids = new Set(screens.map((s) => s.id));
  const timers = raw.timers.filter(isTimer).filter((t) => ids.has(t.screenId));
  const activeId = ids.has(raw.activeId as string) ? (raw.activeId as string) : screens[0].id;
  return { screens, timers, activeId };
}

/** Same layout and settings on another screen, with every timer back at its start. */
export function copyTimers(timers: Timer[], fromId: string, toId: string): Timer[] {
  return timers
    .filter((t) => t.screenId === fromId)
    .map((t) =>
      reset({ ...t, id: crypto.randomUUID(), screenId: toId, phase: "focus" as const, cycle: 0 }),
    );
}
