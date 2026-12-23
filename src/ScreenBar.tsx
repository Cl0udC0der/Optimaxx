import { useEffect, useRef, useState } from "react";
import type { Screen } from "./board";
import type { Timer } from "./data";

function TitleEditor(props: {
  title: string;
  timerCount: number;
  canDelete: boolean;
  /** `title` is null when the edit was cancelled. */
  onDone: (title: string | null, byKeyboard: boolean) => void;
  onDelete: () => void;
}) {
  const [confirming, setConfirming] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const finished = useRef(false);
  useEffect(() => input.current?.select(), []);

  function done(save: boolean, byKeyboard: boolean) {
    if (finished.current) return; // removing the input can fire a second blur
    finished.current = true;
    props.onDone((save && input.current?.value.trim()) || null, byKeyboard);
  }

  return (
    <form
      className="title-edit"
      onSubmit={(e) => {
        e.preventDefault();
        done(true, true);
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") done(false, true);
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) done(true, false);
      }}
    >
      <input
        ref={input}
        aria-label="Screen title"
        defaultValue={props.title}
        maxLength={30}
        autoComplete="off"
      />
      {props.canDelete ? (
        <button
          type="button"
          className="link delete"
          onMouseDown={(e) => e.preventDefault()} // keep the input focused, so the edit stays open
          onClick={() => {
            if (!confirming) return setConfirming(true);
            finished.current = true;
            props.onDelete();
          }}
        >
          {confirming
            ? `click again to delete with ${props.timerCount} ${props.timerCount === 1 ? "timer" : "timers"}`
            : "delete screen"}
        </button>
      ) : (
        <span className="meta">Enter to save</span>
      )}
    </form>
  );
}

export function ScreenBar(props: {
  screens: Screen[];
  active: Screen;
  timers: Timer[];
  editing: boolean;
  onEditing: (editing: boolean) => void;
  onStep: (by: 1 | -1) => void;
  onSelect: (id: string) => void;
  onRename: (title: string) => void;
  onDelete: () => void;
}) {
  const { screens, active } = props;
  const title = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef(false);
  useEffect(() => {
    if (props.editing || !returnFocus.current) return;
    returnFocus.current = false;
    title.current?.focus();
  }, [props.editing]);

  const at = screens.indexOf(active);
  const many = screens.length > 1;
  // Loops round, so Next always leads somewhere.
  const previous = screens[(at - 1 + screens.length) % screens.length];
  const next = screens[(at + 1) % screens.length];
  const isRunning = (s: Screen) => props.timers.some((t) => t.screenId === s.id && t.endsAt !== null);

  return (
    <nav className="screens" aria-label="Timer screens">
      {many && (
        <button
          className="turn previous"
          aria-label={`Previous screen: ${previous.title}`}
          title="Previous screen (←)"
          onClick={() => props.onStep(-1)}
        >
          <b aria-hidden="true">←</b>
          <span>{previous.title}</span>
        </button>
      )}
      <div className="screen-title">
        {props.editing ? (
          <TitleEditor
            key={active.id}
            title={active.title}
            timerCount={props.timers.filter((t) => t.screenId === active.id).length}
            canDelete={many}
            onDone={(value, byKeyboard) => {
              returnFocus.current = byKeyboard;
              if (value) props.onRename(value);
              props.onEditing(false);
            }}
            onDelete={props.onDelete}
          />
        ) : (
          <>
            <h1 aria-live="polite">
              <button ref={title} title="Rename this screen" onClick={() => props.onEditing(true)}>
                {active.title}
              </button>
            </h1>
            {many && (
              <div className="marks">
                {screens.map((s, i) => (
                  <button
                    key={s.id}
                    aria-label={`${s.title}, screen ${i + 1} of ${screens.length}${isRunning(s) ? ", timer running" : ""}`}
                    title={isRunning(s) ? `${s.title} (timer running)` : s.title}
                    aria-current={s === active ? "true" : undefined}
                    data-running={isRunning(s) || undefined}
                    onClick={() => props.onSelect(s.id)}
                  />
                ))}
              </div>
            )}
          </>
        )}
      </div>
      {many && (
        <button
          className="turn next"
          aria-label={`Next screen: ${next.title}`}
          title="Next screen (→)"
          onClick={() => props.onStep(1)}
        >
          <span>{next.title}</span>
          <b aria-hidden="true">→</b>
        </button>
      )}
    </nav>
  );
}
