/** Placement rules for tiles on the timer grid. Positions count blocks from the top left. */
export interface Rect {
  col: number;
  row: number;
  w: number;
  h: number;
}

/** Which edges are being dragged: x -1 = left, 1 = right; y -1 = top, 1 = bottom; 0 = neither. */
export interface Edges {
  x: -1 | 0 | 1;
  y: -1 | 0 | 1;
}

export const COLS = 3;
export const MAX_H = 2;
/** An edge has to pass this share of a block to take it. */
export const TRIGGER = 0.5;
/** Once taken, the edge must come back this much further to give it up, so the hint can't flicker. */
export const HYSTERESIS = 0.1;

/** Sizes that the - and + buttons step through, as [w, h]. */
const STEPS: [number, number][] = [
  [1, 1],
  [2, 1],
  [1, 2],
  [3, 1],
  [2, 2],
  [3, 2],
];

export function fits(r: Rect, others: Rect[]): boolean {
  const inside =
    r.col >= 0 && r.row >= 0 && r.w >= 1 && r.h >= 1 && r.h <= MAX_H && r.col + r.w <= COLS;
  return (
    inside &&
    !others.some(
      (o) =>
        r.col < o.col + o.w && o.col < r.col + r.w && r.row < o.row + o.h && o.row < r.row + r.h,
    )
  );
}

/** First free 1x1 block, reading left to right and top to bottom. */
export function firstGap(others: Rect[]): Rect {
  for (let i = 0; ; i++) {
    const r = { col: i % COLS, row: Math.floor(i / COLS), w: 1, h: 1 };
    if (fits(r, others)) return r;
  }
}

/**
 * Turns how far an edge has moved outwards (in blocks, negative = inwards) into whole blocks.
 * `prev` is the last answer in this drag.
 */
export function snap(moved: number, prev: number): number {
  const sign = moved < 0 ? -1 : 1;
  const distance = Math.abs(moved);
  let n = Math.max(0, prev * sign);
  while (distance > n + TRIGGER) n++;
  while (n > 0 && distance < n - TRIGGER - HYSTERESIS) n--;
  return n === 0 ? 0 : n * sign;
}

function moveEdge(r: Rect, axis: "x" | "y", side: number, by: 1 | -1): Rect {
  return axis === "x"
    ? { ...r, w: r.w + by, col: side < 0 ? r.col - by : r.col }
    : { ...r, h: r.h + by, row: side < 0 ? r.row - by : r.row };
}

/** Moves the dragged edges by up to `dx`/`dy` blocks, stopping at neighbours and grid limits. */
export function resize(start: Rect, edges: Edges, dx: number, dy: number, others: Rect[]): Rect {
  let r = start;
  const left = { x: edges.x ? dx : 0, y: edges.y ? dy : 0 };
  for (const axis of ["x", "y"] as const) {
    for (; left[axis] < 0; left[axis]++) {
      const next = moveEdge(r, axis, edges[axis], -1);
      if (fits(next, others)) r = next;
    }
  }
  // Grow one block at a time, taking turns, so a corner gets as much of both as will fit.
  while (left.x > 0 || left.y > 0) {
    for (const axis of ["x", "y"] as const) {
      if (left[axis] <= 0) continue;
      const next = moveEdge(r, axis, edges[axis], 1);
      if (fits(next, others)) {
        r = next;
        left[axis]--;
      } else {
        left[axis] = 0;
      }
    }
  }
  return r;
}

/** The next larger (1) or smaller (-1) size that fits around the tile, or null. */
export function step(start: Rect, dir: 1 | -1, others: Rect[]): Rect | null {
  const rows = Math.max(MAX_H, ...[start, ...others].map((r) => r.row + r.h));
  const at = STEPS.findIndex(([w, h]) => w === start.w && h === start.h);
  for (let i = at + dir; i >= 0 && i < STEPS.length; i += dir) {
    const [w, h] = STEPS[i];
    const options: Rect[] = [];
    for (let up = 0; up <= Math.max(0, h - start.h); up++)
      for (let back = 0; back <= Math.max(0, w - start.w); back++)
        options.push({ col: start.col - back, row: start.row - up, w, h });
    const ok = options.filter((r) => fits(r, others));
    // Prefer space that already exists over adding a new row at the bottom.
    const best = ok.find((r) => r.row + r.h <= rows) ?? ok[0];
    if (best) return best;
  }
  return null;
}
