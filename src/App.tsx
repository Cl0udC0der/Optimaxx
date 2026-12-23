import { useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import { copyTimers } from "./board";
import { PHASE_LABEL, dateKey, finish, minutesByDay, newTimer } from "./data";
import type { Session, Timer } from "./data";
import { Dock } from "./Dock";
import type { Page } from "./Dock";
import { Home } from "./Home";
import { firstGap } from "./layout";
import { ScreenBar } from "./ScreenBar";
import { save } from "./state";
import type { Saved } from "./state";
import { Stats } from "./Stats";
import { Timers } from "./Timers";

const pageFromHash = (): Page => {
  const h = location.hash.slice(1);
  return h === "timer" || h === "stats" ? h : "home";
};

/** "Screen 2", "Screen 3" and so on, skipping names already taken. */
function freshTitle(screens: { title: string }[]): string {
  let n = screens.length + 1;
  while (screens.some((s) => s.title === `Screen ${n}`)) n++;
  return `Screen ${n}`;
}

let audio: AudioContext | undefined;
function chime() {
  audio ??= new AudioContext();
  for (const [i, freq] of [880, 660, 880].entries()) {
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    const at = audio.currentTime + i * 0.2;
    osc.type = "square";
    osc.frequency.value = freq;
    gain.gain.value = 0.06;
    osc.connect(gain).connect(audio.destination);
    osc.start(at);
    osc.stop(at + 0.12);
  }
}

function announce(t: Timer) {
  chime();
  if ("Notification" in window && Notification.permission === "granted") {
    new Notification(t.name, {
      body: t.mode === "pomodoro" ? `${PHASE_LABEL[t.phase]} finished` : "Time's up",
    });
  }
}

/**
 * Saves one part of the state whenever it changes, but not the value it was loaded with.
 * Returns false while the latest attempt has failed.
 */
function useSave<K extends keyof Saved>(key: K, value: Saved[K]): boolean {
  const [ok, setOk] = useState(true);
  const last = useRef(value);
  useEffect(() => {
    if (last.current === value) return;
    last.current = value;
    save(key, value).then(
      () => setOk(true),
      (error: unknown) => {
        console.error(`Couldn't save ${key}`, error);
        setOk(false);
      },
    );
  }, [key, value]);
  return ok;
}

export default function App({ saved }: { saved: Saved }) {
  const [today, setToday] = useState(() => dateKey(new Date()));
  const [page, setPage] = useState(pageFromHash);
  const [screens, setScreens] = useState(saved.board.screens);
  const [timers, setTimers] = useState(saved.board.timers);
  const [activeId, setActiveId] = useState(saved.board.activeId);
  const [habits, setHabits] = useState(saved.habits);
  const [tasks, setTasks] = useState(saved.tasks);
  const [logs, setLogs] = useState(saved.logs);
  const [sessions, setSessions] = useState(saved.sessions);
  const focus = useMemo(() => minutesByDay(sessions), [sessions]);
  const [focusId, setFocusId] = useState<string | null>(null);

  function setLog(habitId: string, change: (v: number) => number) {
    const day = dateKey(new Date());
    setLogs((l) => ({ ...l, [day]: { ...l[day], [habitId]: change(l[day]?.[habitId] ?? 0) } }));
  }

  const board = useMemo(() => ({ screens, timers, activeId }), [screens, timers, activeId]);
  const allSaved = [
    useSave("board", board),
    useSave("tasks", tasks),
    useSave("habits", habits),
    useSave("logs", logs),
    useSave("sessions", sessions),
  ].every(Boolean);

  const active = screens.find((s) => s.id === activeId) ?? screens[0];
  const [turn, setTurn] = useState<1 | -1>(1); // which way the last screen change went
  const [renaming, setRenaming] = useState(false);
  const swipe = useRef<{ x: number; y: number } | null>(null);

  function showScreen(id: string, direction: 1 | -1) {
    setFocusId(null);
    setRenaming(false);
    setTurn(direction);
    setActiveId(id);
  }
  function stepScreen(by: 1 | -1) {
    if (screens.length < 2) return;
    const at = screens.indexOf(active) + by;
    showScreen(screens[(at + screens.length) % screens.length].id, by);
  }
  /** Opens straight into its title, ready to type over. */
  function addScreen(title: string, copy: boolean) {
    const id = crypto.randomUUID();
    const copies = copy ? copyTimers(timers, active.id, id) : [];
    setScreens((ss) => [...ss, { id, title }]);
    setTimers((ts) => [...ts, ...copies]);
    showScreen(id, 1);
    setRenaming(true);
  }
  function deleteScreen() {
    const at = screens.indexOf(active);
    const next = screens[at - 1] ?? screens[at + 1];
    if (!next) return; // always keep one screen
    setScreens((ss) => ss.filter((s) => s.id !== active.id));
    setTimers((ts) => ts.filter((t) => t.screenId !== active.id));
    showScreen(next.id, at > 0 ? -1 : 1);
  }
  function addTimer() {
    setFocusId(null);
    const t = newTimer({ screenId: active.id });
    setTimers((ts) => [
      ...ts,
      { ...t, ...firstGap(ts.filter((x) => x.screenId === active.id)) },
    ]);
  }

  // Left and right arrows turn screens, unless something else is using the keys.
  const onArrow = useEffectEvent((e: KeyboardEvent) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    if (page !== "timer" || focusId || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if ((e.target as Element).closest?.("input, select, dialog, [popover]")) return;
    e.preventDefault();
    stepScreen(e.key === "ArrowRight" ? 1 : -1);
  });
  useEffect(() => {
    const listener = (e: KeyboardEvent) => onArrow(e);
    addEventListener("keydown", listener);
    return () => removeEventListener("keydown", listener);
  }, []);

  const timersRef = useRef(timers);
  useEffect(() => {
    timersRef.current = timers;
  }, [timers]);

  // Runs on every page, so timers still finish while you're looking at Home.
  useEffect(() => {
    const id = setInterval(() => {
      const now = Date.now();
      setToday(dateKey(new Date(now)));
      const due = (t: Timer) => t.endsAt !== null && t.endsAt <= now;
      const done = timersRef.current.filter(due);
      if (done.length === 0) return;
      const advance = (ts: Timer[]) => ts.map((t) => (due(t) ? finish(t, now) : t));
      timersRef.current = advance(timersRef.current); // so the next tick can't count these again
      setTimers(advance);
      for (const t of done) {
        announce(t);
        if (t.mode !== "pomodoro" || t.phase !== "focus") continue;
        // The app may have been closed, so use the time it ended, not the time we noticed.
        const endedAt = t.endsAt!;
        const session: Session = {
          id: crypto.randomUUID(),
          timerId: t.id,
          timerName: t.name,
          endedAt,
          minutes: Math.round(t.durations.focus / 60),
        };
        setSessions((ss) => [...ss, session]);
        const day = dateKey(new Date(endedAt));
        const habitId = t.linkedHabitId;
        if (habitId)
          setLogs((l) => ({ ...l, [day]: { ...l[day], [habitId]: (l[day]?.[habitId] ?? 0) + 1 } }));
      }
    }, 250);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    const onHash = () => setPage(pageFromHash());
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !document.querySelector("dialog[open]")) setFocusId(null);
    };
    addEventListener("hashchange", onHash);
    addEventListener("keydown", onKey);
    return () => {
      removeEventListener("hashchange", onHash);
      removeEventListener("keydown", onKey);
    };
  }, []);

  return (
    <div className="app">
      {!allSaved && (
        <p className="save-error" role="alert">
          Your latest changes couldn't be saved on this device.
        </p>
      )}
      {page === "home" && (
        <Home {...{ tasks, habits, logs, today, setTasks, setHabits, setLog }} />
      )}
      {page === "timer" && (
        <div
          className="timer-page"
          onTouchStart={(e) => {
            const skip = focusId || e.touches.length > 1 || (e.target as Element).closest(".handle, input, dialog");
            swipe.current = skip ? null : { x: e.touches[0].clientX, y: e.touches[0].clientY };
          }}
          onTouchEnd={(e) => {
            if (!swipe.current) return;
            const dx = e.changedTouches[0].clientX - swipe.current.x;
            const dy = e.changedTouches[0].clientY - swipe.current.y;
            swipe.current = null;
            if (Math.abs(dx) > 60 && Math.abs(dx) > 2 * Math.abs(dy)) stepScreen(dx < 0 ? 1 : -1);
          }}
        >
          {!focusId && (
            <ScreenBar
              screens={screens}
              active={active}
              timers={timers}
              editing={renaming}
              onEditing={setRenaming}
              onStep={stepScreen}
              onSelect={(id) =>
                showScreen(id, screens.findIndex((s) => s.id === id) < screens.indexOf(active) ? -1 : 1)
              }
              onRename={(title) =>
                setScreens((ss) => ss.map((s) => (s.id === active.id ? { ...s, title } : s)))
              }
              onDelete={deleteScreen}
            />
          )}
          <Timers
            key={active.id}
            timers={timers.filter((t) => t.screenId === active.id)}
            habits={habits}
            focusId={focusId}
            turn={turn}
            onAdd={addTimer}
            onFocus={setFocusId}
            onChange={(t) => setTimers((ts) => ts.map((x) => (x.id === t.id ? t : x)))}
            onDelete={(id) => {
              setTimers((ts) => ts.filter((x) => x.id !== id));
              if (id === focusId) setFocusId(null);
            }}
          />
        </div>
      )}
      {page === "stats" && <Stats {...{ habits, logs, focus, today }} />}
      <Dock
        page={page}
        onGo={(p) => {
          setFocusId(null);
          location.hash = p;
        }}
        add={
          page === "timer"
            ? [
                { label: "Timer", hint: "on this screen", onPick: addTimer },
                { label: "Screen", hint: "empty", onPick: () => addScreen(freshTitle(screens), false) },
                {
                  label: "Screen copy",
                  hint: "same timers",
                  onPick: () => addScreen(`${active.title.slice(0, 25)} copy`, true),
                },
              ]
            : []
        }
      />
    </div>
  );
}
