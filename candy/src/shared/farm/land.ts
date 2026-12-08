// Where a farm grows next. The land spreads out evenly around its middle, one plot at a time, so it
// stays a compact block that fits the screen instead of a strip running off one side.
type Cell = { x: number; y: number };

const SIDES = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;

/**
 * The one piece of land that is for sale. The farm grows in square rings around its middle: the ring
 * round the starting plots fills first (2 by 2 becomes 4 by 4), then the ring round that (6 by 6).
 * Inside a ring the middles of the sides come before the corners, and each buy goes to the side that
 * leaves the farm best balanced: one right, the next left, then up, then down.
 */
export const nextLot = (plots: readonly Cell[]): Cell | null => {
  if (!plots.length) return null;
  const taken = new Set(plots.map((p) => `${p.x},${p.y}`));
  const sx = plots.reduce((s, p) => s + p.x, 0);
  const sy = plots.reduce((s, p) => s + p.y, 0);
  // The middle is the middle of the plots the farm started with, so they stay at its heart. A farm
  // that grew lopsided before this rule (an old strip) fills in around where its plots really are.
  const half = (v: number) => Math.round(v * 2) / 2;
  const start = plots.slice(0, 4);
  let mx = half(start.reduce((s, p) => s + p.x, 0) / start.length);
  let my = half(start.reduce((s, p) => s + p.y, 0) / start.length);
  if ((sx / plots.length - mx) ** 2 + (sy / plots.length - my) ** 2 > 1) {
    mx = half(sx / plots.length);
    my = half(sy / plots.length);
  }
  const n = plots.length + 1;
  let best: Cell | null = null;
  let bestScore: number[] | null = null;
  const seen = new Set<string>();
  for (const p of plots)
    for (const [dx, dy] of SIDES) {
      const x = p.x + dx;
      const y = p.y + dy;
      const k = `${x},${y}`;
      if (taken.has(k) || seen.has(k)) continue;
      seen.add(k);
      const ring = Math.round(Math.max(Math.abs(x - mx), Math.abs(y - my)) * 2);
      const far = Math.round(((x - mx) ** 2 + (y - my) ** 2) * 1e6);
      const lean = Math.round((((sx + x) / n - mx) ** 2 + ((sy + y) / n - my) ** 2) * 1e6);
      // Last, the land further right on screen, so the choice never depends on the order of the plots.
      const score = [ring, far, lean, -(x - y), -x];
      if (!bestScore || less(score, bestScore)) {
        best = { x, y };
        bestScore = score;
      }
    }
  return best;
};

const less = (a: readonly number[], b: readonly number[]): boolean => {
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i]! < b[i]!;
  return false;
};
