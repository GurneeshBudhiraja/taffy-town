// A tiny 5-row pixel font, drawn in code so the game has its own lettering without any
// font files (the Reddit iframe cannot load remote fonts).
const G: Record<string, string[]> = {
  A: ['.##.', '#..#', '####', '#..#', '#..#'],
  B: ['###.', '#..#', '###.', '#..#', '###.'],
  C: ['.###', '#...', '#...', '#...', '.###'],
  D: ['###.', '#..#', '#..#', '#..#', '###.'],
  E: ['####', '#...', '###.', '#...', '####'],
  F: ['####', '#...', '###.', '#...', '#...'],
  G: ['.###', '#...', '#.##', '#..#', '.###'],
  H: ['#..#', '#..#', '####', '#..#', '#..#'],
  I: ['###', '.#.', '.#.', '.#.', '###'],
  J: ['..##', '...#', '...#', '#..#', '.##.'],
  K: ['#..#', '#.#.', '##..', '#.#.', '#..#'],
  L: ['#...', '#...', '#...', '#...', '####'],
  M: ['#...#', '##.##', '#.#.#', '#...#', '#...#'],
  N: ['#...#', '##..#', '#.#.#', '#..##', '#...#'],
  O: ['.##.', '#..#', '#..#', '#..#', '.##.'],
  P: ['###.', '#..#', '###.', '#...', '#...'],
  Q: ['.##.', '#..#', '#..#', '#.#.', '.#.#'],
  R: ['###.', '#..#', '###.', '#.#.', '#..#'],
  S: ['.###', '#...', '.##.', '...#', '###.'],
  T: ['###', '.#.', '.#.', '.#.', '.#.'],
  U: ['#..#', '#..#', '#..#', '#..#', '.##.'],
  V: ['#...#', '#...#', '#...#', '.#.#.', '..#..'],
  W: ['#...#', '#...#', '#.#.#', '##.##', '#...#'],
  X: ['#..#', '#..#', '.##.', '#..#', '#..#'],
  Y: ['#.#', '#.#', '.#.', '.#.', '.#.'],
  Z: ['####', '...#', '.##.', '#...', '####'],
  '0': ['###', '#.#', '#.#', '#.#', '###'],
  '1': ['.#.', '##.', '.#.', '.#.', '###'],
  '2': ['###', '..#', '###', '#..', '###'],
  '3': ['###', '..#', '###', '..#', '###'],
  '4': ['#.#', '#.#', '###', '..#', '..#'],
  '5': ['###', '#..', '###', '..#', '###'],
  '6': ['###', '#..', '###', '#.#', '###'],
  '7': ['###', '..#', '..#', '..#', '..#'],
  '8': ['###', '#.#', '###', '#.#', '###'],
  '9': ['###', '#.#', '###', '..#', '###'],
  '#': ['.#.#.', '#####', '.#.#.', '#####', '.#.#.'],
  '!': ['#', '#', '#', '.', '#'],
  '?': ['###', '..#', '.#.', '...', '.#.'],
  '+': ['...', '.#.', '###', '.#.', '...'],
  '-': ['...', '...', '###', '...', '...'],
  ':': ['.', '#', '.', '#', '.'],
  '.': ['.', '.', '.', '.', '#'],
  "'": ['#', '#', '.', '.', '.'],
  '/': ['..#', '..#', '.#.', '#..', '#..'],
  ' ': ['..', '..', '..', '..', '..'],
};

export type PixelRun = { rects: { x: number; y: number }[]; width: number; height: number };

/** Lays text out on a unit grid (1 = one font pixel). */
export const layoutPixelText = (text: string): PixelRun => {
  const rects: { x: number; y: number }[] = [];
  let x = 0;
  for (const ch of text.toUpperCase()) {
    const g = G[ch] ?? G['?']!;
    const w = g[0]!.length;
    for (let r = 0; r < 5; r++) for (let c = 0; c < w; c++) if (g[r]![c] === '#') rects.push({ x: x + c, y: r });
    x += w + 1;
  }
  return { rects, width: Math.max(0, x - 1), height: 5 };
};

const cache = new Map<string, PixelRun>();
const run = (text: string): PixelRun => {
  let r = cache.get(text);
  if (!r) {
    r = layoutPixelText(text);
    cache.set(text, r);
  }
  return r;
};

/** Draws pixel text centred on (cx, cy). `px` is the size of one font pixel. */
export const drawPixelText = (
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  cy: number,
  px: number,
  fill: string,
  outline?: string
): void => {
  const r = run(text);
  const x0 = cx - (r.width * px) / 2;
  const y0 = cy - (r.height * px) / 2;
  if (outline) {
    ctx.fillStyle = outline;
    const o = Math.max(1, px * 0.55);
    for (const p of r.rects) ctx.fillRect(x0 + p.x * px - o, y0 + p.y * px - o, px + 2 * o, px + 2 * o);
  }
  ctx.fillStyle = fill;
  for (const p of r.rects) ctx.fillRect(x0 + p.x * px - 0.2, y0 + p.y * px - 0.2, px + 0.4, px + 0.4);
};
