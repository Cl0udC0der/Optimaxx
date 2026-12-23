import { useState } from "react";
import type { CSSProperties } from "react";
import { addDays, habitStats, shortDate } from "./data";
import type { FocusLog, Habit, Logs } from "./data";
import { Tile } from "./ui";

export function Stats(props: { habits: Habit[]; logs: Logs; focus: FocusLog; today: string }) {
  const { today } = props;
  const [asTable, setAsTable] = useState(false);
  const [picked, setPicked] = useState<number | null>(null);
  const days = Array.from({ length: 30 }, (_, i) => {
    const day = addDays(today, i - 29);
    return { day, min: props.focus[day] ?? 0 };
  });
  const top = Math.max(60, Math.ceil(Math.max(...days.map((d) => d.min)) / 60) * 60);
  const total = days.reduce((sum, d) => sum + d.min, 0);
  const bar = picked === null ? null : days[picked];

  return (
    <main className="grid">
      <Tile title="Habits" size="1x3" aside={<span className="meta">rate covers the last 30 days</span>}>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>Habit</th>
                <th>Streak</th>
                <th>Best</th>
                <th>Rate</th>
              </tr>
            </thead>
            <tbody>
              {props.habits
                .filter((h) => !h.archived)
                .map((h) => {
                  const s = habitStats(h, today, props.logs);
                  return (
                    <tr key={h.id}>
                      <th scope="row">{h.name}</th>
                      <td>{s.current}</td>
                      <td>{s.best}</td>
                      <td>{s.rate === null ? "–" : `${s.rate}%`}</td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
          {!props.habits.some((h) => !h.archived) && (
            <p className="empty">No habits yet. Add them on the Home page.</p>
          )}
        </div>
      </Tile>
      <Tile
        title="Focus minutes per day"
        size="1x3"
        aside={
          <span className="tools">
            <span className="meta" role="status">
              {bar ? `${shortDate(bar.day)}: ${bar.min} min` : `${total.toLocaleString("en-GB")} min in 30 days`}
            </span>
            <button className="link" onClick={() => setAsTable(!asTable)}>
              {asTable ? "chart" : "table"}
            </button>
          </span>
        }
      >
        {asTable ? (
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th>Day</th>
                  <th>Minutes</th>
                </tr>
              </thead>
              <tbody>
                {days.toReversed().map((d) => (
                  <tr key={d.day}>
                    <th scope="row">{shortDate(d.day)}</th>
                    <td>{d.min}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="bars" onPointerLeave={() => setPicked(null)}>
            {[0, 0.5, 1].map((f) => (
              <span key={f} className="gridline" style={{ "--at": f } as CSSProperties}>
                {top * f}
              </span>
            ))}
            <div className="cols">
              {days.map((d, i) => (
                <div
                  key={d.day}
                  className="col"
                  tabIndex={0}
                  role="img"
                  aria-label={`${shortDate(d.day)}: ${d.min} minutes`}
                  onPointerEnter={() => setPicked(i)}
                  onFocus={() => setPicked(i)}
                  onBlur={() => setPicked(null)}
                >
                  <i style={{ height: `${(d.min / top) * 100}%` }} />
                  {(29 - i) % 7 === 0 && <span>{shortDate(d.day)}</span>}
                </div>
              ))}
            </div>
          </div>
        )}
      </Tile>
    </main>
  );
}
