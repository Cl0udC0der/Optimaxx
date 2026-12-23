import { describe, expect, test } from "vite-plus/test";
import { firstGap, resize, snap, step } from "./layout";
import type { Rect } from "./layout";

const at = (col: number, row: number, w = 1, h = 1): Rect => ({ col, row, w, h });
const right = { x: 1, y: 0 } as const;
const bottom = { x: 0, y: 1 } as const;
const corner = { x: 1, y: 1 } as const;

describe("snap", () => {
  test("expands past 50% of a block, not at it", () => {
    expect(snap(0.5, 0)).toBe(0);
    expect(snap(0.51, 0)).toBe(1);
    expect(snap(1.51, 1)).toBe(2);
  });
  test("contracts past 50% of the last block", () => {
    expect(snap(-0.49, 0)).toBe(0);
    expect(snap(-0.51, 0)).toBe(-1);
  });
  test("only reverses after another 10%", () => {
    expect(snap(0.45, 1)).toBe(1);
    expect(snap(0.39, 1)).toBe(0);
    expect(snap(-0.45, -1)).toBe(-1);
    expect(snap(-0.39, -1)).toBe(0);
  });
  test("copes with a jump across the start", () => {
    expect(snap(-1.6, 2)).toBe(-2);
  });
});

describe("resize", () => {
  test("fills empty space up to all three columns and two rows", () => {
    expect(resize(at(0, 0), right, 5, 0, [])).toEqual(at(0, 0, 3, 1));
    expect(resize(at(0, 0), bottom, 0, 5, [])).toEqual(at(0, 0, 1, 2));
    expect(resize(at(0, 0), corner, 5, 5, [])).toEqual(at(0, 0, 3, 2));
  });
  test("stops at a neighbour", () => {
    expect(resize(at(0, 0), right, 2, 0, [at(2, 0)])).toEqual(at(0, 0, 2, 1));
    expect(resize(at(0, 0), right, 2, 0, [at(1, 0)])).toEqual(at(0, 0));
  });
  test("a corner still grows one way when the other is blocked", () => {
    expect(resize(at(0, 0), corner, 1, 1, [at(1, 0)])).toEqual(at(0, 0, 1, 2));
  });
  test("left and top edges move the tile's origin", () => {
    expect(resize(at(2, 1), { x: -1, y: -1 }, 1, 1, [])).toEqual(at(1, 0, 2, 2));
    expect(resize(at(0, 0, 3, 1), { x: -1, y: 0 }, -1, 0, [])).toEqual(at(1, 0, 2, 1));
  });
  test("never shrinks below 1x1", () => {
    expect(resize(at(0, 0, 2, 2), corner, -5, -5, [])).toEqual(at(0, 0));
  });
});

describe("placement", () => {
  test("a new timer takes the first gap", () => {
    expect(firstGap([at(0, 0), at(1, 0), at(2, 0, 1, 2)])).toEqual(at(0, 1));
    expect(firstGap([at(0, 0, 3, 2)])).toEqual(at(0, 2));
  });
  test("buttons skip sizes that don't fit", () => {
    expect(step(at(0, 0), 1, [at(1, 0)])).toEqual(at(0, 0, 1, 2));
    expect(step(at(2, 0), 1, [])).toEqual(at(1, 0, 2, 1));
    expect(step(at(0, 0), -1, [])).toBeNull();
    expect(step(at(0, 0, 3, 2), 1, [])).toBeNull();
  });
  test("buttons grow upwards before adding a row", () => {
    expect(step(at(0, 1), 1, [at(1, 0), at(1, 1)])).toEqual(at(0, 0, 1, 2));
  });
});
