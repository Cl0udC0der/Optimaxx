import { useRef } from "react";
import home from "../Icons/home.svg?raw";
import stats from "../Icons/bar-chart-2.svg?raw";
import clock from "../Icons/clock.svg?raw";
import plus from "../Icons/plus.svg?raw";

export type Page = "stats" | "home" | "timer";

export interface AddItem {
  label: string;
  hint: string;
  onPick: () => void;
}

const LINKS: { page: Page; label: string; svg: string }[] = [
  { page: "stats", label: "Statistics", svg: stats },
  { page: "home", label: "Home", svg: home },
  { page: "timer", label: "Timer", svg: clock },
];

/** `add` lists what + can add to the current page. With nothing to add, + is disabled. */
export function Dock(props: { page: Page; onGo: (p: Page) => void; add: AddItem[] }) {
  const menu = useRef<HTMLDivElement>(null);
  const canAdd = props.add.length > 0;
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
          aria-label="Add"
          title={canAdd ? "Add a timer or screen" : "Nothing to add on this page yet"}
          disabled={!canAdd}
          popoverTarget="add-menu"
          dangerouslySetInnerHTML={{ __html: plus }}
        />
      </nav>
      {/* A native popover closes on Esc or an outside click by itself. */}
      <div
        ref={menu}
        id="add-menu"
        className="add-menu"
        popover="auto"
        onToggle={(e) => {
          if (e.newState === "open") menu.current?.querySelector("button")?.focus();
        }}
      >
        {props.add.map((item) => (
          <button
            key={item.label}
            onClick={() => {
              menu.current?.hidePopover();
              item.onPick();
            }}
          >
            {item.label}
            <span className="meta">{item.hint}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
