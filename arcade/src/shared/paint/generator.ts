// Turns any drawing into a level, deterministically.
//
// 1. Cut: simulate painting the picture from the outside in. Repeatedly pick a colour that the
//    frame can currently reach, make a cart with some (often all) of the shots one lap would
//    use, and apply it. The resulting cart order finishes the picture with no cart ever parking.
// 2. Deal: place the carts into lanes, keeping that order within each lane, so the level is
//    solvable by construction.
// 3. Shuffle (medium/hard): try swaps and cross-lane moves; keep each one only if the solver
//    still finishes the level within the bay limit. The solver's answer becomes par.
import { makeRng, type Rng } from '../core';
import { CELLS, MAX_COLOR, encodeCells, runLap, type Cart, type Level } from './sim';
import { solve } from './solver';

export const LEVEL_VERSION = 1;

type Proto = { color: number; shots: number };

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

const cut = (cells: readonly number[], rng: Rng, cap: number, tight: number): Proto[] => {
  const painted = new Uint8Array(CELLS);
  const remaining: number[] = Array.from({ length: MAX_COLOR + 1 }, () => 0);
  let left = 0;
  for (let i = 0; i < CELLS; i++) {
    const c = cells[i]!;
    if (c === 0) painted[i] = 1;
    else {
      remaining[c] = remaining[c]! + 1;
      left++;
    }
  }
  const out: Proto[] = [];
  let prev = -1;
  while (left > 0) {
    const reach: { color: number; m: number }[] = [];
    for (let c = 1; c <= MAX_COLOR; c++) {
      if (!remaining[c]) continue;
      const m = 999 - runLap(cells, painted.slice(), c, 999);
      if (m > 0) reach.push({ color: c, m });
    }
    if (reach.length === 0) break; // cannot happen: the outermost unpainted cell is always visible
    const anyBig = reach.some((r) => r.m >= 2);
    const weights = reach.map((r) => {
      let w = Math.pow(Math.min(r.m, cap), 1.5);
      if (r.m === 1 && anyBig && remaining[r.color]! > 1) w *= 0.12;
      if (r.color === prev) w *= 0.35;
      return w;
    });
    let roll = rng.next() * weights.reduce((a, b) => a + b, 0);
    let pick = reach[0]!;
    for (let i = 0; i < reach.length; i++) {
      roll -= weights[i]!;
      if (roll <= 0) {
        pick = reach[i]!;
        break;
      }
    }
    let k: number;
    if (pick.m <= cap) k = rng.chance(tight) ? pick.m : rng.int(Math.max(1, Math.ceil(pick.m / 2)), pick.m);
    else k = rng.int(Math.max(2, Math.ceil(cap * 0.6)), cap);
    // never leave a lonely single shot of this colour behind if we can help it
    if (remaining[pick.color]! - k === 1 && k < pick.m && k < cap) k++;
    runLap(cells, painted, pick.color, k);
    remaining[pick.color] = remaining[pick.color]! - k;
    left -= k;
    out.push({ color: pick.color, shots: k });
    prev = pick.color;
  }
  return out;
};

const deal = (seq: Proto[], laneCount: number, rng: Rng): Proto[][] => {
  const lanes: Proto[][] = Array.from({ length: laneCount }, () => []);
  const maxLen = Math.ceil(seq.length / laneCount);
  let last = -1;
  let run = 0;
  for (const p of seq) {
    let open = lanes.map((_, i) => i).filter((i) => lanes[i]!.length < maxLen);
    if (run >= 2 && open.length > 1) open = open.filter((i) => i !== last);
    const l = rng.pick(open);
    run = l === last ? run + 1 : 1;
    last = l;
    lanes[l]!.push(p);
  }
  return lanes;
};

const withIds = (lanes: Proto[][]): Cart[][] => {
  let id = 0;
  return lanes.map((lane) => lane.map((p) => ({ id: id++, color: p.color, shots: p.shots })));
};

export type GenStats = { carts: number; swaps: number; nodes: number };

export const generateLevelWithStats = (cells: readonly number[], diff: number, salt = ''): { level: Level; stats: GenStats } => {
  const d = clamp(Math.round(diff), 1, 3);
  const rng = makeRng(`paint:v${LEVEL_VERSION}:${encodeCells(cells)}:${d}:${salt}`);
  const paintedCount = cells.reduce((n, c) => n + (c ? 1 : 0), 0);
  const target = clamp(Math.round(paintedCount / 8), 8, 17) + (d - 2);

  let best: Proto[] = [];
  let bestScore = Infinity;
  for (let attempt = 0; attempt < 8; attempt++) {
    const cap = clamp(Math.round((paintedCount / target) * 1.6) + (attempt % 4) - 1, 4, 16);
    const tight = d === 1 ? 0.55 : d === 2 ? 0.7 : 0.85;
    const seq = cut(cells, rng, cap, tight);
    const ones = seq.filter((p) => p.shots === 1).length;
    const score = Math.abs(seq.length - target) + ones * 0.75;
    if (score < bestScore) {
      best = seq;
      bestScore = score;
    }
  }

  const laneCount = best.length <= 9 ? 3 : d === 1 ? 3 : best.length >= 14 ? 4 : 3;
  let lanes = deal(best, laneCount, rng);
  const bay = d === 3 ? 2 : 3;
  let par = best.length;
  let nodes = 0;
  let accepted = 0;

  const wantSwaps = d === 1 ? 0 : d === 2 ? Math.round(best.length * 0.35) : Math.round(best.length * 0.8);
  const allowResends = d === 2 ? 1 : 3;
  const perCheck = 12000;
  const totalBudget = 90000;
  for (let tries = 0; tries < wantSwaps * 4 && accepted < wantSwaps && nodes < totalBudget; tries++) {
    const cand = lanes.map((l) => l.slice());
    if (rng.chance(0.7)) {
      const l = rng.int(0, cand.length - 1);
      const lane = cand[l]!;
      if (lane.length < 2) continue;
      const i = rng.int(0, lane.length - 2);
      const a = lane[i]!;
      const b = lane[i + 1]!;
      if (a.color === b.color && a.shots === b.shots) continue;
      lane[i] = b;
      lane[i + 1] = a;
    } else {
      const from = rng.int(0, cand.length - 1);
      const to = rng.int(0, cand.length - 1);
      const src = cand[from]!;
      const dst = cand[to]!;
      if (from === to || src.length < 2 || dst.length >= src.length + 1) continue;
      const [moved] = src.splice(rng.int(0, src.length - 1), 1);
      if (!moved) continue;
      dst.splice(rng.int(0, dst.length), 0, moved);
    }
    const sol = solve(cells, { lanes: withIds(cand), bay, par: 0, diff: d }, { maxResends: allowResends, nodeBudget: perCheck });
    nodes += sol.nodes;
    if (sol.solved) {
      lanes = cand;
      par = best.length + sol.resends;
      accepted++;
    }
  }

  return { level: { lanes: withIds(lanes), bay, par, diff: d }, stats: { carts: best.length, swaps: accepted, nodes } };
};

export const generateLevel = (cells: readonly number[], diff: number, salt = ''): Level =>
  generateLevelWithStats(cells, diff, salt).level;
