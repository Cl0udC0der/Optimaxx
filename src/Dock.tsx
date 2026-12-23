import home from "../Icons/home.svg?raw";
import stats from "../Icons/bar-chart-2.svg?raw";
import clock from "../Icons/clock.svg?raw";
import plus from "../Icons/plus.svg?raw";

export type Page = "stats" | "home" | "timer";

const LINKS: { page: Page; label: string; svg: string }[] = [
  { page: "stats", label: "Statistics", svg: stats },
  { page: "home", label: "Home", svg: home },
  { page: "timer", label: "Timer", svg: clock },
];

export function Dock(props: { page: Page; onGo: (p: Page) => void; onAdd: () => void }) {
  const canAdd = props.page === "timer";
  return (
    <div className="dock-zone">
      <nav className="dock" aria-label="Main">
        {LINKS.map((l) => (
          <button
            key={l.page}
            aria-label={l.label}
            title={l.label}
            aria-current={props.page === l.page ? "page" : undefined}
            onClick={() => props.onGo(l.page)}
            dangerouslySetInnerHTML={{ __html: l.svg }}
          />
        ))}
        <button
          aria-label="Add timer"
          title={canAdd ? "Add timer" : "Nothing to add on this page yet"}
          disabled={!canAdd}
          onClick={props.onAdd}
          dangerouslySetInnerHTML={{ __html: plus }}
        />
      </nav>
    </div>
  );
}
