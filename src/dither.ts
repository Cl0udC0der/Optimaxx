/** Ordered (Bayer 8x8) dither that fades from solid at the bottom to nothing at the top. */
const DOT = 4; // screen pixels per dither pixel
const ROWS = 96;

function bayer(x: number, y: number): number {
  let v = 0;
  for (let bit = 0; bit < 3; bit++) {
    const bx = (x >> bit) & 1;
    const by = (y >> bit) & 1;
    v = v * 4 + ((bx ^ by) * 2 + by);
  }
  return (v + 0.5) / 64;
}

let cached: string | undefined;

/** A CSS mask image: 32px wide, repeats sideways. CSS supplies the colour. */
export function ditherMask(): string {
  if (cached) return cached;
  const canvas = document.createElement("canvas");
  canvas.width = 8 * DOT;
  canvas.height = ROWS * DOT;
  const ctx = canvas.getContext("2d")!;
  for (let y = 0; y < ROWS; y++) {
    const density = ((y + 1) / ROWS) ** 1.5 * 0.8;
    for (let x = 0; x < 8; x++) {
      if (bayer(x, y) < density) ctx.fillRect(x * DOT, y * DOT, DOT, DOT);
    }
  }
  return (cached = `url(${canvas.toDataURL()})`);
}
