import { useEffect, useRef, useState } from "react";
import type { CSSProperties, PointerEvent } from "react";
import { PHASE_LABEL, durationMs, hms, remaining, reset, toggle } from "./data";
import type { Habit, Phase, Timer } from "./data";
import { ditherMask } from "./dither";
import { resize, snap, step } from "./layout";
import type { Edges, Rect } from "./layout";
import { Dialog, useNow } from "./ui";

const TICKS = Array.from({ length: 60 }, (_, i) => i);

function Dial({ timer, now }: { timer: Timer; now: number }) {
  const left = remaining(timer, now);
  const isBreak = timer.mode === "pomodoro" && timer.phase !== "focus";
  const started = timer.endsAt !== null || left < durationMs(timer);
  return (
    <div className="dial">
      <svg viewBox="0 0 200 200" role="timer" aria-label={`${hms(left)} remaining`}>
        {TICKS.map((i) => (
          <line
            key={i}
            className={i % 5 ? "tick" : "tick major"}
            x1="100"
            x2="100"
            y1="3"
            y2={i % 5 ? 7 : 11}
            transform={`rotate(${i * 6} 100 100)`}
          />
        ))}
        <circle className="track" cx="100" cy="100" r="80" />
        {started && (
          <circle
            className={isBreak ? "arc break" : "arc"}
            cx="100"
            cy="100"
            r="80"
            pathLength="1"
            strokeDasharray={`${left / durationMs(timer)} 1`}
            transform="rotate(-90 100 100)"
          />
        )}
        {timer.mode === "pomodoro" && (
          <text className="phase" x="100" y="74">
            {PHASE_LABEL[timer.phase].toUpperCase()}
          </text>
        )}
        <text className="digits" x="100" y="110">
          {hms(left)}
        </text>
        {timer.mode === "pomodoro" &&
          [0, 1, 2, 3].map((i) => (
            <rect
              key={i}
              className={i < timer.cycle ? "dot on" : "dot"}
              x={76 + i * 14}
              y="128"
              width="6"
              height="6"
            />
          ))}
      </svg>
    </div>
  );
}

const HANDLES: Edges[] = [
  { x: 0, y: -1 },
  { x: 0, y: 1 },
  { x: -1, y: 0 },
  { x: 1, y: 0 },
  // Corners come last so they sit on top of the edges.
  { x: -1, y: -1 },
  { x: 1, y: -1 },
  { x: -1, y: 1 },
  { x: 1, y: 1 },
];

const place = (r: Rect): CSSProperties => ({
  gridColumn: `${r.col + 1} / span ${r.w}`,
  gridRow: `${r.row + 1} / span ${r.h}`,
});

interface Drag {
  id: string;
  edges: Edges;
  x: number;
  y: number;
  /** Size of one block plus the gap, in pixels. */
  pitchX: number;
  pitchY: number;
  dx: number;
  dy: number;
  /** Where the tile lands if released now. */
  rect: Rect;
  /** The pointer is asking for space that's taken or off the grid. */
  blocked: boolean;
}

/** Edge dragging: the tile stays put and a hint shows the result until release. */
function useResize(timers: Timer[], onChange: (t: Timer) => void) {
  // The ref is the truth during a drag; the state only draws the hint.
  const ref = useRef<Drag | null>(null);
  const [hint, setHint] = useState<Drag | null>(null);
  const set = (d: Drag | null) => {
    ref.current = d;
    setHint(d);
  };
  const others = (id: string) => timers.filter((t) => t.id !== id);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      ref.current = null;
      setHint(null);
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, []);

  return {
    hint,
    handleProps: (t: Timer, edges: Edges) => ({
      onPointerDown(e: PointerEvent<HTMLElement>) {
        if (e.button !== 0) return;
        const box = e.currentTarget.parentElement!.getBoundingClientRect();
        const gap = parseFloat(getComputedStyle(e.currentTarget.closest(".grid")!).columnGap);
        e.currentTarget.setPointerCapture(e.pointerId);
        ref.current = {
          id: t.id,
          edges,
          x: e.clientX,
          y: e.clientY,
          pitchX: (box.width + gap) / t.w,
          pitchY: (box.height + gap) / t.h,
          dx: 0,
          dy: 0,
          rect: t,
          blocked: false,
        };
      },
      onPointerMove(e: PointerEvent<HTMLElement>) {
        const d = ref.current;
        if (!d || (!hint && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 4)) return;
        const dx = snap((d.edges.x * (e.clientX - d.x)) / d.pitchX, d.dx);
        const dy = snap((d.edges.y * (e.clientY - d.y)) / d.pitchY, d.dy);
        const rect = resize(t, d.edges, dx, dy, others(t.id));
        const blocked =
          (d.edges.x !== 0 && dx > rect.w - t.w) || (d.edges.y !== 0 && dy > rect.h - t.h);
        set({ ...d, dx, dy, rect, blocked });
      },
      onPointerUp() {
        const d = ref.current;
        if (!d) return;
        set(null);
        const { col, row, w, h } = d.rect;
        onChange({ ...t, col, row, w, h });
      },
      onPointerCancel: () => set(null),
      onDoubleClick: () => onChange({ ...t, ...resize(t, edges, 9, 9, others(t.id)) }),
    }),
  };
}

function TimerTile(props: {
  timer: Timer;
  habits: Habit[];
  now: number;
  focused: boolean;
  smaller: Rect | null;
  larger: Rect | null;
  handleProps: ReturnType<typeof useResize>["handleProps"];
  onChange: (t: Timer) => void;
  onEdit: () => void;
  onFocus: () => void;
}) {
  const { timer: t, now } = props;
  const running = t.endsAt !== null;
  const untouched = !running && t.remainingMs === durationMs(t);
  const habit = props.habits.find((h) => h.id === t.linkedHabitId);

  return (
    // The name button is the keyboard route to the same edit panel.
    <section
      className="tile timer"
      data-size={props.focused ? "full" : undefined}
      style={props.focused ? undefined : place(t)}
      aria-label={t.name}
      onClick={(e) => {
        if (!(e.target as Element).closest("button, .handle")) props.onEdit();
      }}
    >
      <header className="tile-head">
        <h2>
          <button className="name" onClick={props.onEdit} title="Edit timer">
            {t.name}
          </button>
        </h2>
        <div className="tools">
          {!props.focused && (
            <span className="sizers">
              <button
                className="icon-btn"
                aria-label="Shrink tile"
                title="Shrink tile"
                disabled={!props.smaller}
                onClick={() => props.onChange({ ...t, ...props.smaller })}
              >
                −
              </button>
              <button
                className="icon-btn"
                aria-label="Grow tile"
                title={props.larger ? "Grow tile" : "No room to grow"}
                disabled={!props.larger}
                onClick={() => props.onChange({ ...t, ...props.larger })}
              >
                +
              </button>
            </span>
          )}
          <button
            className="icon-btn"
            aria-label={props.focused ? "Exit focus view" : "Focus view"}
            title={props.focused ? "Exit focus view (Esc)" : "Focus view"}
            onClick={props.onFocus}
          >
            <svg viewBox="0 0 24 24" className="glyph">
              <path
                d={
                  props.focused
                    ? "M4 14h6v6M20 10h-6V4M14 10l7-7M3 21l7-7"
                    : "M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"
                }
              />
            </svg>
          </button>
        </div>
      </header>
      {props.focused && (
        <div
          className="dither"
          aria-hidden="true"
          data-state={!running ? "idle" : t.mode === "pomodoro" && t.phase !== "focus" ? "break" : "focus"}
          style={{ "--dither": ditherMask() } as CSSProperties}
        />
      )}
      <Dial timer={t} now={now} />
      <footer className="controls">
        <button
          className="play"
          aria-label={running ? "Pause" : "Start"}
          onClick={() => {
            // Browsers only allow the permission prompt from a click.
            if (!running && "Notification" in window && Notification.permission === "default")
              void Notification.requestPermission();
            props.onChange(toggle(t, Date.now()));
          }}
        >
          <svg viewBox="0 0 24 24">
            <path d={running ? "M7 5h3v14H7zM14 5h3v14h-3z" : "M8 5v14l11-7z"} />
          </svg>
        </button>
        <button
          className="reset"
          aria-label="Reset"
          disabled={untouched}
          onClick={() => props.onChange(reset(t))}
        >
          <svg viewBox="0 0 24 24" className="glyph">
            <path d="M4 4v6h6M4.5 15a8 8 0 1 0 1-8.5L4 10" />
          </svg>
        </button>
      </footer>
      <p className="note">
        {t.mode === "countdown" ? (t.repeat ? "repeats" : "once") : habit ? `+1 ${habit.name}` : " "}
      </p>
      {/* Pointer only. The - and + buttons do the same job without dragging. */}
      {!props.focused &&
        HANDLES.map((edges) => (
          <span
            key={`${edges.x},${edges.y}`}
            className="handle"
            aria-hidden="true"
            data-x={edges.x}
            data-y={edges.y}
            {...props.handleProps(t, edges)}
          />
        ))}
    </section>
  );
}

const num = (f: FormData, key: string) => Math.max(0, Math.floor(Number(f.get(key)) || 0));

function EditTimer(props: {
  timer: Timer;
  habits: Habit[];
  onSave: (t: Timer) => void;
  onDelete: () => void;
  onClose: () => void;
}) {
  const t = props.timer;
  const [mode, setMode] = useState(t.mode);
  const field = (label: string, name: string, value: number, max: number, min = 0) => (
    <label>
      {label}
      <input type="number" name={name} defaultValue={value} min={min} max={max} required />
    </label>
  );

  function save(f: FormData) {
    const durations = { ...t.durations };
    if (mode === "countdown") {
      durations.countdown = Math.max(1, num(f, "h") * 3600 + num(f, "m") * 60 + num(f, "s"));
    } else {
      for (const p of ["focus", "short", "long"] as Phase[])
        durations[p] = Math.max(1, num(f, p)) * 60;
    }
    const next: Timer = {
      ...t,
      name: (f.get("name") as string).trim() || "Timer",
      mode,
      durations,
      repeat: mode === "countdown" && f.get("repeat") === "on",
      linkedHabitId: mode === "pomodoro" ? (f.get("habit") as string) || null : null,
    };
    // Renaming keeps a running timer going. Changing its length restarts it.
    const timeChanged = mode !== t.mode || durationMs(next) !== durationMs(t);
    props.onSave(timeChanged ? reset(next) : next);
  }

  const c = t.durations.countdown;
  const countHabits = props.habits.filter((h) => h.kind === "count" && !h.archived);
  return (
    <Dialog title="Edit timer" onClose={props.onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save(new FormData(e.currentTarget));
        }}
      >
        <label>
          Name
          <input name="name" defaultValue={t.name} maxLength={40} />
        </label>
        <div className="segmented" role="group" aria-label="Mode">
          {(["pomodoro", "countdown"] as const).map((m) => (
            <button type="button" key={m} aria-pressed={mode === m} onClick={() => setMode(m)}>
              {m}
            </button>
          ))}
        </div>
        {mode === "countdown" ? (
          <>
            <div className="row">
              {field("Hours", "h", Math.floor(c / 3600), 23)}
              {field("Minutes", "m", Math.floor(c / 60) % 60, 59)}
              {field("Seconds", "s", c % 60, 59)}
            </div>
            <label className="check">
              <input type="checkbox" name="repeat" defaultChecked={t.repeat} />
              Repeat until stopped
            </label>
          </>
        ) : (
          <>
            <div className="row">
              {field("Focus min", "focus", t.durations.focus / 60, 600, 1)}
              {field("Short min", "short", t.durations.short / 60, 600, 1)}
              {field("Long min", "long", t.durations.long / 60, 600, 1)}
            </div>
            <label>
              Each focus session adds 1 to
              <select name="habit" defaultValue={t.linkedHabitId ?? ""}>
                <option value="">No habit</option>
                {countHabits.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.name}
                  </option>
                ))}
              </select>
            </label>
          </>
        )}
        <div className="actions">
          <button type="button" className="danger" onClick={props.onDelete}>
            Delete timer
          </button>
          <button type="submit" className="primary">
            Save
          </button>
        </div>
      </form>
    </Dialog>
  );
}

export function Timers(props: {
  timers: Timer[];
  habits: Habit[];
  focusId: string | null;
  onFocus: (id: string | null) => void;
  onChange: (t: Timer) => void;
  onDelete: (id: string) => void;
}) {
  const now = useNow(200);
  const [editId, setEditId] = useState<string | null>(null);
  const focused = props.timers.find((t) => t.id === props.focusId);
  const editing = props.timers.find((t) => t.id === editId);
  const { hint, handleProps } = useResize(props.timers, props.onChange);
  // Reading order, for the keyboard and for the phone's single column.
  const ordered = props.timers.toSorted((a, b) => a.row - b.row || a.col - b.col);
  const others = (t: Timer) => props.timers.filter((x) => x.id !== t.id);
  return (
    <main className={focused ? "grid focus" : "grid"}>
      {(focused ? [focused] : ordered).map((t) => (
        <TimerTile
          key={t.id}
          timer={t}
          habits={props.habits}
          now={now}
          focused={t === focused}
          smaller={step(t, -1, others(t))}
          larger={step(t, 1, others(t))}
          handleProps={handleProps}
          onChange={props.onChange}
          onEdit={() => setEditId(t.id)}
          onFocus={() => props.onFocus(focused ? null : t.id)}
        />
      ))}
      {hint && <div className="hint" data-blocked={hint.blocked || undefined} style={place(hint.rect)} />}
      {props.timers.length === 0 && <p className="empty">No timers. Press + in the dock to add one.</p>}
      {editing && (
        <EditTimer
          key={editing.id}
          timer={editing}
          habits={props.habits}
          onClose={() => setEditId(null)}
          onSave={(t) => {
            props.onChange(t);
            setEditId(null);
          }}
          onDelete={() => {
            props.onDelete(editing.id);
            setEditId(null);
          }}
        />
      )}
    </main>
  );
}
