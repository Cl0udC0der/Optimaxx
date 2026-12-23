import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";

export function useNow(everyMs: number): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), everyMs);
    return () => clearInterval(id);
  }, [everyMs]);
  return now;
}

export function Tile(props: {
  title: string;
  size?: string;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="tile" data-size={props.size ?? "1x1"} aria-label={props.title}>
      <header className="tile-head">
        <h2>{props.title}</h2>
        {props.aside}
      </header>
      {props.children}
    </section>
  );
}

export function Dialog(props: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (ref.current && !ref.current.open) ref.current.showModal();
  }, []);
  return (
    <dialog ref={ref} onClose={props.onClose} aria-label={props.title}>
      <header className="tile-head">
        <h2>{props.title}</h2>
        <button className="icon-btn" aria-label="Close" onClick={props.onClose}>
          ✕
        </button>
      </header>
      {props.children}
    </dialog>
  );
}
