// Full Bars: signal maths. Shared by the client (live preview) and the server (the score
// that counts is always recomputed on the server).
import type { Piece, Plan } from './plan';

/** Extra cost for signal to pass through a wall (index = wall strength). */
export const WALL_COST = [0, 2, 5];
/** A device's cell counts this many times. */
export const DEVICE_WEIGHT = 3;

export type Placement = number[]; // placement[k] = cell of piece k, or -1 if still in the tray

/** bars[c] in 0..3 for one transmitter of `power` standing on `cell`. */
export const barsFrom = (plan: Plan, cell: number, power: number): Uint8Array => {
  const { w, h, floor, wallE, wallS } = plan;
  const n = w * h;
  const dist = new Int16Array(n).fill(999);
  dist[cell] = 0;
  // Costs are small integers, so a bucket queue is plenty.
  const buckets: number[][] = Array.from({ length: power + 2 }, () => []);
  buckets[0]!.push(cell);
  for (let d = 0; d <= power; d++) {
    const b = buckets[d]!;
    for (let q = 0; q < b.length; q++) {
      const c = b[q]!;
      if (dist[c] !== d) continue;
      const x = c % w;
      const y = (c - x) / w;
      const tryStep = (to: number, wall: number) => {
        if (!floor[to]) return;
        const nd = d + 1 + WALL_COST[wall]!;
        if (nd <= power && nd < dist[to]!) {
          dist[to] = nd;
          buckets[nd]!.push(to);
        }
      };
      if (x < w - 1) tryStep(c + 1, wallE[c]!);
      if (x > 0) tryStep(c - 1, wallE[c - 1]!);
      if (y < h - 1) tryStep(c + w, wallS[c]!);
      if (y > 0) tryStep(c - w, wallS[c - w]!);
    }
  }
  const bars = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const s = power - dist[i]!;
    bars[i] = dist[i] === 999 ? 0 : s >= 4 ? 3 : s >= 2 ? 2 : s >= 0 ? 1 : 0;
  }
  return bars;
};

const cache = new WeakMap<Plan, Map<string, Uint8Array>>();
export const barsFromCached = (plan: Plan, cell: number, power: number): Uint8Array => {
  let m = cache.get(plan);
  if (!m) cache.set(plan, (m = new Map()));
  const k = cell + ':' + power;
  let v = m.get(k);
  if (!v) m.set(k, (v = barsFrom(plan, cell, power)));
  return v;
};

export const cellWeights = (plan: Plan): Uint8Array => {
  const wgt = new Uint8Array(plan.w * plan.h);
  for (let i = 0; i < wgt.length; i++) wgt[i] = plan.floor[i] ? 1 : 0;
  for (const d of plan.devices) wgt[d.cell] = DEVICE_WEIGHT;
  return wgt;
};

/** Combined bars for a (possibly partial) placement. */
export const coverage = (plan: Plan, placement: Placement): Uint8Array => {
  const n = plan.w * plan.h;
  const out = new Uint8Array(n);
  placement.forEach((cell, k) => {
    if (cell < 0) return;
    const b = barsFromCached(plan, cell, plan.pieces[k]!.power);
    for (let i = 0; i < n; i++) if (b[i]! > out[i]!) out[i] = b[i]!;
  });
  return out;
};

export const scoreOf = (plan: Plan, bars: Uint8Array): number => {
  const wgt = cellWeights(plan);
  let s = 0;
  for (let i = 0; i < bars.length; i++) s += bars[i]! * wgt[i]!;
  return s;
};

export const maxPossible = (plan: Plan): number => scoreOf(plan, new Uint8Array(plan.w * plan.h).fill(3));

/** Cells a transmitter may stand on: floor, not on a device. */
export const placeable = (plan: Plan): number[] => {
  const dev = new Set([...plan.devices.map((d) => d.cell), ...plan.blocked]);
  const out: number[] = [];
  for (let i = 0; i < plan.floor.length; i++) if (plan.floor[i] && !dev.has(i)) out.push(i);
  return out;
};

export const isValidPlacement = (plan: Plan, placement: Placement): boolean => {
  if (!Array.isArray(placement) || placement.length !== plan.pieces.length) return false;
  const ok = new Set(placeable(plan));
  const seen = new Set<number>();
  for (const c of placement) {
    if (!Number.isInteger(c) || !ok.has(c) || seen.has(c)) return false;
    seen.add(c);
  }
  return true;
};

export type Best = { score: number; placement: Placement; ties: number };

/** Exhaustive search for the best possible score. Fast enough for these sizes (tens of ms). */
export const solveBest = (plan: Plan): Best => {
  const cells = placeable(plan);
  const n = plan.w * plan.h;
  const wgt = cellWeights(plan);
  // Group identical pieces so we do not count permutations of the same kind twice.
  const order = plan.pieces.map((p, k) => ({ p, k })).sort((a, b) => b.p.power - a.p.power);
  const maps: Uint8Array[][] = order.map(({ p }) => cells.map((c) => barsFromCached(plan, c, p.power)));
  let best = -1;
  let bestSel: number[] = [];
  let ties = 0;
  const sel = new Array<number>(order.length).fill(0);
  const stack: Uint8Array[] = [new Uint8Array(n)];
  for (let i = 0; i < order.length; i++) stack.push(new Uint8Array(n));
  // Upper bound of what the remaining pieces could still add, to prune.
  const rec = (depth: number, cur: Uint8Array, curScore: number) => {
    if (depth === order.length) {
      if (curScore > best) {
        best = curScore;
        bestSel = sel.slice();
        ties = 1;
      } else if (curScore === best) ties++;
      return;
    }
    const samePowerAsPrev = depth > 0 && order[depth]!.p.power === order[depth - 1]!.p.power;
    const start = samePowerAsPrev ? sel[depth - 1]! + 1 : 0;
    const next = stack[depth + 1]!;
    for (let ci = start; ci < cells.length; ci++) {
      // a cell can hold one piece
      let clash = false;
      for (let d = 0; d < depth; d++) if (sel[d] === ci) clash = true;
      if (clash) continue;
      const m = maps[depth]![ci]!;
      let s = 0;
      for (let i = 0; i < n; i++) {
        const v = m[i]! > cur[i]! ? m[i]! : cur[i]!;
        next[i] = v;
        s += v * wgt[i]!;
      }
      sel[depth] = ci;
      rec(depth + 1, next, s);
    }
  };
  rec(0, stack[0]!, 0);
  const placement = new Array<number>(plan.pieces.length).fill(-1);
  order.forEach(({ k }, d) => (placement[k] = cells[bestSel[d]!]!));
  return { score: best, placement, ties };
};

export const STAR_ONE = 0.7;
export const STAR_TWO = 0.9;
/** Scores needed for one and two stars (three stars = the best possible, kept secret until go-live). */
export const starTargets = (best: number): { one: number; two: number } => ({ one: Math.ceil(best * STAR_ONE), two: Math.ceil(best * STAR_TWO) });

export const starsFor = (score: number, best: number): number => {
  const pct = best > 0 ? score / best : 0;
  return pct >= 1 ? 3 : pct >= STAR_TWO ? 2 : pct >= STAR_ONE ? 1 : 0;
};

export const pctOfBest = (score: number, best: number): number => (best > 0 ? Math.floor((score / best) * 100) : 0);

/**
 * The landlord's quick setup: the biggest router goes in the middle of the biggest room,
 * the next in the next biggest, and so on. Decent but lazy, so even the day's first player
 * has a rival worth beating.
 */
export const greedySetup = (plan: Plan): { score: number; placement: Placement } => {
  const ok = new Set(placeable(plan));
  const rooms = plan.rooms.slice().sort((a, b) => b.cells.length - a.cells.length);
  const order = plan.pieces.map((p, k) => ({ p, k })).sort((a, b) => b.p.power - a.p.power);
  const placement = new Array<number>(plan.pieces.length).fill(-1);
  order.forEach(({ k }, idx) => {
    const room = rooms[idx % rooms.length]!;
    const cx = room.cells.reduce((s, c) => s + (c % plan.w), 0) / room.cells.length;
    const cy = room.cells.reduce((s, c) => s + Math.floor(c / plan.w), 0) / room.cells.length;
    const pool = (room.cells.some((c) => ok.has(c) && !placement.includes(c)) ? room.cells : [...ok]).filter((c) => ok.has(c) && !placement.includes(c));
    pool.sort((p, q) => Math.hypot((p % plan.w) - cx, Math.floor(p / plan.w) - cy) - Math.hypot((q % plan.w) - cx, Math.floor(q / plan.w) - cy));
    placement[k] = pool[0] ?? -1;
  });
  return { score: scoreOf(plan, coverage(plan, placement)), placement };
};
