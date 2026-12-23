import { memo, useMemo, useState } from "react";
import type { Dispatch, SetStateAction } from "react";
import { EVERY_DAY, addDays, dateKey, dayProgress, isDone, isScheduled, parseKey, shortDate } from "./data";
import type { Habit, Logs, Task } from "./data";
import { Dialog, Tile, useNow } from "./ui";

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

function Tasks(props: { tasks: Task[]; today: string; setTasks: Dispatch<SetStateAction<Task[]>> }) {
  const { today, setTasks } = props;
  const [hasDate, setHasDate] = useState(false);
  const visible = props.tasks.filter((t) => !t.doneOn || t.doneOn === today);
  return (
    <Tile title="Tasks" aside={<span className="meta">{visible.filter((t) => !t.doneOn).length} open</span>}>
      <form
        className="add"
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          const title = (f.get("title") as string).trim();
          if (!title) return;
          const dueDate = (f.get("due") as string) || null;
          setTasks((ts) => [{ id: crypto.randomUUID(), title, dueDate, doneOn: null }, ...ts]);
          e.currentTarget.reset();
          setHasDate(false);
        }}
      >
        <input name="title" placeholder="Add a task" aria-label="Task title" autoComplete="off" />
        {/* Only the picker icon shows until a date is chosen. */}
        <input
          name="due"
          type="date"
          aria-label="Due date (optional)"
          data-set={hasDate || undefined}
          onChange={(e) => setHasDate(!!e.target.value)}
        />
        <button type="submit">Add</button>
      </form>
      <ul className="list">
        {visible.map((t) => (
          <li key={t.id}>
            <label className={t.doneOn ? "check done" : "check"}>
              <input
                type="checkbox"
                checked={!!t.doneOn}
                onChange={() =>
                  setTasks((ts) =>
                    ts.map((x) => (x.id === t.id ? { ...x, doneOn: x.doneOn ? null : today } : x)),
                  )
                }
              />
              <span className="grow">{t.title}</span>
              {t.dueDate && (
                <span className={!t.doneOn && t.dueDate < today ? "meta late" : "meta"}>
                  {t.dueDate === today ? "today" : shortDate(t.dueDate)}
                </span>
              )}
            </label>
          </li>
        ))}
        {visible.length === 0 && <li className="empty">No tasks. Add one above.</li>}
      </ul>
    </Tile>
  );
}

function ManageHabits(props: {
  habits: Habit[];
  today: string;
  setHabits: Dispatch<SetStateAction<Habit[]>>;
  onClose: () => void;
}) {
  const [editId, setEditId] = useState<string | null>(null);
  const h = props.habits.find((x) => x.id === editId);
  return (
    <Dialog title="Manage habits" onClose={props.onClose}>
      <ul className="list">
        {props.habits
          .filter((x) => !x.archived)
          .map((x) => (
            <li key={x.id} className="manage-row">
              <span className="grow">{x.name}</span>
              <button onClick={() => setEditId(x.id)} aria-pressed={x.id === editId}>
                Edit
              </button>
              <button
                onClick={() => {
                  props.setHabits((hs) => hs.map((y) => (y.id === x.id ? { ...y, archived: true } : y)));
                  if (x.id === editId) setEditId(null);
                }}
              >
                Archive
              </button>
            </li>
          ))}
      </ul>
      <form
        key={editId ?? "new"}
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          const name = (f.get("name") as string).trim();
          if (!name) return;
          const target = Math.max(1, Math.floor(Number(f.get("target")) || 1));
          const days = f.getAll("day").map(Number);
          const next: Habit = {
            id: h?.id ?? crypto.randomUUID(),
            createdOn: h?.createdOn ?? props.today,
            archived: false,
            name,
            target,
            kind: target > 1 ? "count" : "binary",
            days: days.length ? days : EVERY_DAY,
          };
          props.setHabits((hs) => (h ? hs.map((x) => (x.id === h.id ? next : x)) : [...hs, next]));
          setEditId(null);
          e.currentTarget.reset();
        }}
      >
        <div className="row">
          <label className="wide">
            {h ? "Name" : "New habit"}
            <input name="name" defaultValue={h?.name} maxLength={40} required />
          </label>
          <label>
            Times a day
            <input name="target" type="number" min={1} max={99} defaultValue={h?.target ?? 1} />
          </label>
        </div>
        <fieldset className="days">
          <legend>Days</legend>
          {WEEKDAYS.map((d, i) => (
            <label key={d}>
              <input type="checkbox" name="day" value={i} defaultChecked={(h?.days ?? EVERY_DAY).includes(i)} />
              <span>{d}</span>
            </label>
          ))}
        </fieldset>
        <div className="actions">
          {h ? (
            <button type="button" onClick={() => setEditId(null)}>
              Cancel
            </button>
          ) : (
            <span />
          )}
          <button type="submit" className="primary">
            {h ? "Save habit" : "Add habit"}
          </button>
        </div>
      </form>
    </Dialog>
  );
}

function Habits(props: {
  habits: Habit[];
  logs: Logs;
  today: string;
  setHabits: Dispatch<SetStateAction<Habit[]>>;
  setLog: (habitId: string, change: (v: number) => number) => void;
}) {
  const { today, logs } = props;
  const [managing, setManaging] = useState(false);
  const due = props.habits.filter((h) => isScheduled(h, today));
  return (
    <Tile
      title="Habits"
      aside={
        <button className="link" onClick={() => setManaging(true)}>
          manage
        </button>
      }
    >
      <ul className="list">
        {due.map((h) => {
          const v = logs[today]?.[h.id] ?? 0;
          const done = isDone(h, today, logs);
          const count = h.kind === "count";
          const filled = Math.min(10, Math.round((v / h.target) * 10));
          return (
            <li key={h.id} className={done ? "habit done" : "habit"}>
              <button
                className="habit-main"
                aria-pressed={count ? undefined : done}
                aria-label={count ? `${h.name}, ${v} of ${h.target}. Add 1` : h.name}
                onClick={() => props.setLog(h.id, (x) => (count ? x + 1 : x ? 0 : 1))}
              >
                <span className="grow">{h.name}</span>
                {count ? (
                  <>
                    <span className="meter" aria-hidden="true">
                      <b>{"█".repeat(filled)}</b>
                      {"░".repeat(10 - filled)}
                    </span>
                    <span className="value">
                      {v}/{h.target}
                    </span>
                  </>
                ) : (
                  <span className="value">{done ? "[x]" : "[ ]"}</span>
                )}
              </button>
              {count && (
                <button
                  className="icon-btn"
                  aria-label={`Take 1 off ${h.name}`}
                  disabled={v === 0}
                  onClick={() => props.setLog(h.id, (x) => Math.max(0, x - 1))}
                >
                  −
                </button>
              )}
            </li>
          );
        })}
        {due.length === 0 && (
          <li className="empty">
            {props.habits.some((h) => !h.archived) ? (
              "No habits today."
            ) : (
              <>
                No habits yet.{" "}
                <button className="link" onClick={() => setManaging(true)}>
                  add one
                </button>
              </>
            )}
          </li>
        )}
      </ul>
      {managing && (
        <ManageHabits
          habits={props.habits}
          today={today}
          setHabits={props.setHabits}
          onClose={() => setManaging(false)}
        />
      )}
    </Tile>
  );
}

function Calendar({ tasks, today }: { tasks: Task[]; today: string }) {
  const now = new Date(useNow(1000));
  const first = new Date(now.getFullYear(), now.getMonth(), 1);
  const count = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const open = tasks.filter((t) => t.dueDate && !t.doneOn);
  const dueDays = new Set(open.map((t) => t.dueDate));
  const upcoming = open
    .filter((t) => t.dueDate! >= today)
    .sort((a, b) => a.dueDate!.localeCompare(b.dueDate!));
  return (
    <Tile
      title="Calendar"
      aside={
        <span className="meta">
          {now.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" })}
        </span>
      }
    >
      <div className="scroll">
        <p className="clock">
          {now.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}
          <small>{String(now.getSeconds()).padStart(2, "0")}</small>
        </p>
        <div className="month">
          {WEEKDAYS.map((d) => (
            <span key={d} className="meta">
              {d}
            </span>
          ))}
          {Array.from({ length: count }, (_, i) => {
            const key = dateKey(new Date(now.getFullYear(), now.getMonth(), i + 1));
            return (
              <span
                key={key}
                className={dueDays.has(key) ? "due" : undefined}
                aria-current={key === today ? "date" : undefined}
                style={i === 0 ? { gridColumnStart: first.getDay() + 1 } : undefined}
              >
                {i + 1}
              </span>
            );
          })}
        </div>
        <h3>Upcoming</h3>
        <ul className="plain">
          {upcoming.map((t) => (
            <li key={t.id}>
              <span className="grow">{t.title}</span>
              <span className="meta">{t.dueDate === today ? "today" : shortDate(t.dueDate!)}</span>
            </li>
          ))}
          {upcoming.length === 0 && <li className="empty">No tasks with a due date.</li>}
        </ul>
      </div>
    </Tile>
  );
}

const WEEKS = 53;
const STEP = 13;

const Graph = memo(function Graph(props: { habits: Habit[]; logs: Logs; today: string }) {
  const { habits, logs, today } = props;
  const [picked, setPicked] = useState<number | null>(null);
  const cells = useMemo(() => {
    const start = addDays(today, -(WEEKS - 1) * 7 - parseKey(today).getDay());
    const out: { day: string; due: number; done: number; level: number }[] = [];
    for (let day = start; day <= today; day = addDays(day, 1)) {
      const { due, done } = dayProgress(habits, day, logs);
      const level = done === 0 ? 0 : Math.min(4, Math.floor((done / due) * 4) + 1);
      out.push({ day, due, done, level });
    }
    return out;
  }, [habits, logs, today]);

  const cell = picked === null ? null : cells[picked];
  const perfect = cells.filter((c) => c.due > 0 && c.done === c.due).length;
  const move: Record<string, number> = { ArrowLeft: -7, ArrowRight: 7, ArrowUp: -1, ArrowDown: 1 };
  return (
    <Tile
      title="Contributions"
      size="1x3"
      aside={
        <span className="meta" role="status">
          {cell
            ? `${shortDate(cell.day)}: ${cell.due ? `${cell.done} of ${cell.due} habits` : "nothing scheduled"}`
            : `${perfect} days with every habit done`}
        </span>
      }
    >
      <div
        className="graph"
        ref={(el) => {
          if (el) el.scrollLeft = el.scrollWidth; // phones: start at today
        }}
      >
        <svg
          viewBox={`0 0 ${26 + WEEKS * STEP} ${16 + 7 * STEP}`}
          role="img"
          aria-label="Habit completion for the past year. Use the arrow keys to read each day."
          tabIndex={0}
          onPointerLeave={() => setPicked(null)}
          onBlur={() => setPicked(null)}
          onKeyDown={(e) => {
            if (!(e.key in move)) return;
            e.preventDefault();
            setPicked((p) => {
              const next = (p ?? cells.length - 1) + (p === null ? 0 : move[e.key]);
              return next < 0 || next >= cells.length ? p : next;
            });
          }}
        >
          {[1, 3, 5].map((d) => (
            <text key={d} x="0" y={16 + d * STEP + 9}>
              {WEEKDAYS[d]}
            </text>
          ))}
          {cells.map((c, i) => {
            const x = 26 + Math.floor(i / 7) * STEP;
            const monthStart = i % 7 === 0 && parseKey(c.day).getDate() <= 7;
            return (
              <g key={c.day}>
                {monthStart && (
                  <text x={x} y="9">
                    {parseKey(c.day).toLocaleDateString("en-GB", { month: "short" })}
                  </text>
                )}
                <rect
                  className={i === picked ? "cell picked" : "cell"}
                  data-level={c.level}
                  x={x + 0.5}
                  y={16.5 + (i % 7) * STEP}
                  width="10"
                  height="10"
                />
                <rect
                  className="hit"
                  x={x - 1}
                  y={15 + (i % 7) * STEP}
                  width={STEP}
                  height={STEP}
                  onPointerEnter={() => setPicked(i)}
                />
              </g>
            );
          })}
        </svg>
      </div>
      <p className="scale meta" aria-hidden="true">
        less
        <svg viewBox="0 0 65 11">
          {[0, 1, 2, 3, 4].map((l) => (
            <rect key={l} className="cell" data-level={l} x={l * STEP + 0.5} y="0.5" width="10" height="10" />
          ))}
        </svg>
        more
      </p>
    </Tile>
  );
});

export function Home(props: {
  tasks: Task[];
  habits: Habit[];
  logs: Logs;
  today: string;
  setTasks: Dispatch<SetStateAction<Task[]>>;
  setHabits: Dispatch<SetStateAction<Habit[]>>;
  setLog: (habitId: string, change: (v: number) => number) => void;
}) {
  return (
    <main className="grid">
      <Tasks tasks={props.tasks} today={props.today} setTasks={props.setTasks} />
      <Habits {...props} />
      <Calendar tasks={props.tasks} today={props.today} />
      <Graph habits={props.habits} logs={props.logs} today={props.today} />
    </main>
  );
}
