// Searches for a way to finish a level, preferring few re-sends. Used by the generator (to
// prove a level and set par) and by the proof script. Never runs during play.
import { BAY_BASE, CELLS, cartCount, runLap, type Cart, type Level } from './sim';

export type Solution = {
  solved: boolean;
  resends: number; // sends beyond one per cart (-1 when unsolved)
  moves: number[];
  nodes: number;
  exhausted: boolean; // true when every budget up to maxResends was fully explored
};

const keyOf = (painted: Uint8Array, heads: number[], bay: (Cart | null)[]): string => {
  let s = '';
  for (let i = 0; i < CELLS; i += 16) {
    let v = 0;
    for (let b = 0; b < 16 && i + b < CELLS; b++) if (painted[i + b]) v |= 1 << b;
    s += String.fromCharCode(v);
  }
  s += '|' + heads.join(',') + '|';
  const b: number[] = [];
  for (const c of bay) if (c) b.push(c.color * 100 + c.shots);
  b.sort((x, y) => x - y);
  return s + b.join(',');
};

type Opt = { move: number; painted: Uint8Array; leftover: number; hit: number; cost: number; rank: number };

/**
 * Iterative deepening on the number of re-sends allowed (0, 1, 2 ...). With 0 re-sends only
 * carts that empty in one lap may be sent, so the easy case is found almost instantly.
 */
export const solve = (
  target: ArrayLike<number>,
  level: Level,
  opts: { maxResends?: number; nodeBudget?: number } = {}
): Solution => {
  const maxResends = opts.maxResends ?? 4;
  const budget = opts.nodeBudget ?? 60000;
  const lanes = level.lanes;
  const total = cartCount(level);
  let nodes = 0;
  let aborted = false;

  const painted0 = new Uint8Array(CELLS);
  let left0 = 0;
  for (let i = 0; i < CELLS; i++) {
    if (target[i] === 0) painted0[i] = 1;
    else left0++;
  }
  const path: number[] = [];
  const memo = new Map<string, number>();

  const dfs = (painted: Uint8Array, heads: number[], bay: (Cart | null)[], left: number, r: number): boolean => {
    if (left === 0) return true;
    let inBay = 0;
    for (const c of bay) if (c) inBay++;
    if (inBay > r) return false; // every parked cart costs at least one more send
    const key = keyOf(painted, heads, bay);
    const seen = memo.get(key);
    if (seen !== undefined && seen >= r) return false;
    memo.set(key, r);
    if (++nodes > budget) {
      aborted = true;
      return false;
    }

    const options: Opt[] = [];
    for (let l = 0; l < lanes.length; l++) {
      const cart = lanes[l]![heads[l]!];
      if (!cart) continue;
      const p = painted.slice();
      const leftover = runLap(target, p, cart.color, cart.shots);
      const hit = cart.shots - leftover;
      if (leftover === 0) options.push({ move: l, painted: p, leftover, hit, cost: 0, rank: 0 });
      else if (inBay < bay.length && inBay + 1 <= r) options.push({ move: l, painted: p, leftover, hit, cost: 0, rank: 3 });
    }
    if (r > 0) {
      for (let s = 0; s < bay.length; s++) {
        const cart = bay[s];
        if (!cart) continue;
        const p = painted.slice();
        const leftover = runLap(target, p, cart.color, cart.shots);
        const hit = cart.shots - leftover;
        if (hit === 0) continue;
        options.push({ move: BAY_BASE + s, painted: p, leftover, hit, cost: 1, rank: leftover === 0 ? 1 : 2 });
      }
    }
    options.sort((a, b) => a.rank - b.rank || b.hit - a.hit);

    for (const o of options) {
      const h = heads.slice();
      const b = bay.slice();
      if (o.move >= BAY_BASE) {
        const s = o.move - BAY_BASE;
        const cart = bay[s]!;
        b[s] = o.leftover > 0 ? { ...cart, shots: o.leftover } : null;
      } else {
        const cart = lanes[o.move]![heads[o.move]!]!;
        h[o.move] = h[o.move]! + 1;
        if (o.leftover > 0) b[b.indexOf(null)] = { ...cart, shots: o.leftover };
      }
      path.push(o.move);
      if (dfs(o.painted, h, b, left - o.hit, r - o.cost)) return true;
      path.pop();
      if (aborted) return false;
    }
    return false;
  };

  for (let r = 0; r <= maxResends; r++) {
    path.length = 0;
    const ok = dfs(
      painted0.slice(),
      lanes.map(() => 0),
      Array.from({ length: level.bay }, (): Cart | null => null),
      left0,
      r
    );
    if (ok) return { solved: true, resends: path.length - total, moves: path.slice(), nodes, exhausted: false };
    if (aborted) return { solved: false, resends: -1, moves: [], nodes, exhausted: false };
  }
  return { solved: false, resends: -1, moves: [], nodes, exhausted: true };
};
