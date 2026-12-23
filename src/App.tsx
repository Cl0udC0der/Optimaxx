import { useEffect, useRef, useState } from "react";
import { PHASE_LABEL, dateKey, finish, newTimer, sampleData } from "./data";
import type { Timer } from "./data";
import { Dock } from "./Dock";
import type { Page } from "./Dock";
import { Home } from "./Home";
import { firstGap } from "./layout";
import { Stats } from "./Stats";
import { Timers } from "./Timers";

const pageFromHash = (): Page => {
  const h = location.hash.slice(1);
  return h === "timer" || h === "stats" ? h : "home";
};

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

export default function App() {
  const [today, setToday] = useState(() => dateKey(new Date()));
  const [seed] = useState(() => sampleData(today));
  const [page, setPage] = useState(pageFromHash);
  const [timers, setTimers] = useState(seed.timers);
  const [habits, setHabits] = useState(seed.habits);
  const [tasks, setTasks] = useState(seed.tasks);
  const [logs, setLogs] = useState(seed.logs);
  const [focus, setFocus] = useState(seed.focus);
  const [focusId, setFocusId] = useState<string | null>(null);

  function setLog(habitId: string, change: (v: number) => number) {
    const day = dateKey(new Date());
    setLogs((l) => ({ ...l, [day]: { ...l[day], [habitId]: change(l[day]?.[habitId] ?? 0) } }));
  }

  const timersRef = useRef(timers);
  useEffect(() => {
    timersRef.current = timers;
  }, [timers]);

  // Runs on every page, so timers still finish while you're looking at Home.
  useEffect(() => {
    const id = setInterval(() => {
      const now = Date.now();
      const day = dateKey(new Date(now));
      setToday(day);
      const due = (t: Timer) => t.endsAt !== null && t.endsAt <= now;
      const done = timersRef.current.filter(due);
      if (done.length === 0) return;
      setTimers((ts) => ts.map((t) => (due(t) ? finish(t, now) : t)));
      for (const t of done) {
        announce(t);
        if (t.mode !== "pomodoro" || t.phase !== "focus") continue;
        const minutes = Math.round(t.durations.focus / 60);
        setFocus((f) => ({ ...f, [day]: (f[day] ?? 0) + minutes }));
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
      {page === "home" && (
        <Home {...{ tasks, habits, logs, today, setTasks, setHabits, setLog }} />
      )}
      {page === "timer" && (
        <Timers
          timers={timers}
          habits={habits}
          focusId={focusId}
          onFocus={setFocusId}
          onChange={(t) => setTimers((ts) => ts.map((x) => (x.id === t.id ? t : x)))}
          onDelete={(id) => setTimers((ts) => ts.filter((x) => x.id !== id))}
        />
      )}
      {page === "stats" && <Stats {...{ habits, logs, focus, today }} />}
      <Dock
        page={page}
        onGo={(p) => {
          setFocusId(null);
          location.hash = p;
        }}
        onAdd={() => {
          setFocusId(null);
          const t = newTimer();
          setTimers((ts) => [...ts, { ...t, ...firstGap(ts) }]);
        }}
      />
    </div>
  );
}
