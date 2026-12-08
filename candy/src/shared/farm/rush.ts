// The Daily Rush: three minutes, the same farm and the same trucks for everyone that day.
import { makeRng } from '../core';
import type { CandyId } from './candies';

export const RUSH_GATE = 4;

export type RushPlan = {
  day: string;
  /** Seconds. */
  length: number;
  candies: CandyId[];
  plots: { x: number; y: number; candy: CandyId }[];
  /** Trucks and the second (from the start) each one arrives. */
  trucks: { at: number; items: { c: CandyId; q: number }[] }[];
  /** Trucks filled for one, two and three stars. */
  stars: [number, number, number];
  /** 1 = gentle Monday ... 7 = hard Sunday. */
  heat: number;
};

const POOL: CandyId[] = ['lollipop', 'gumdrop', 'cane', 'jellybean'];

export const rushPlan = (day: string): RushPlan => {
  const rng = makeRng(`rush:${day}`);
  const dow = new Date(day + 'T12:00:00Z').getUTCDay(); // 0 = Sunday
  const heat = dow === 0 ? 7 : dow; // Monday 1 ... Sunday 7
  // Lollipops always; two more from the pool, so every day's farm differs.
  const others = POOL.slice(1);
  const a = others.splice(rng.int(0, others.length - 1), 1)[0]!;
  const b = others.splice(rng.int(0, others.length - 1), 1)[0]!;
  const candies: CandyId[] = ['lollipop', a, b];
  const plots = [0, 1, 2].flatMap((col) => [0, 1].map((row) => ({ x: col, y: row, candy: candies[col]! })));
  const length = 180;
  const trucks: RushPlan['trucks'] = [];
  let t = 2;
  // Gaps shrink as the rush goes on, and a little faster later in the week.
  while (t < length - 15) {
    const late = t / length;
    const kinds = late > 0.45 && rng.chance(0.4 + heat * 0.05) ? 2 : 1;
    const pick: CandyId[] = [];
    while (pick.length < kinds) {
      const c = rng.pick(candies);
      if (!pick.includes(c)) pick.push(c);
    }
    const total = Math.min(5, 2 + Math.floor(late * 2.5) + (rng.chance(heat / 14) ? 1 : 0));
    const q = pick.map(() => 1);
    for (let k = kinds; k < total; k++) q[rng.int(0, kinds - 1)]! += 1;
    trucks.push({ at: Math.round(t), items: pick.map((c, i) => ({ c, q: q[i]! })) });
    t += Math.max(8, 18 - late * 9 - heat * 0.4) + rng.int(0, 3);
  }
  const n = trucks.length;
  return { day, length, candies, plots, trucks, heat, stars: [Math.round(n * 0.35), Math.round(n * 0.6), Math.round(n * 0.85)] };
};

/** A plot of the player's own farm, as the Rush lays it out: where it is and what it grows. */
export type RushPlot = { x: number; y: number; candy: CandyId };

/**
 * The day's Rush on the player's own land: the same moments and order sizes for everyone that day, on
 * your own plots, and the vans ask for the candies your plots grow (the day's three candies are swapped
 * for yours, most-planted first), so every order can be grown.
 */
export const rushPlanFor = (day: string, own?: RushPlot[] | null): RushPlan => {
  const plan = rushPlan(day);
  if (!own?.length) return plan;
  const count = new Map<CandyId, number>();
  for (const p of own) count.set(p.candy, (count.get(p.candy) ?? 0) + 1);
  const mine = [...count].sort((a, b) => b[1] - a[1]).map(([c]) => c);
  const swap = (c: CandyId): CandyId => mine[Math.max(0, plan.candies.indexOf(c)) % mine.length]!;
  const trucks = plan.trucks.map((t) => {
    const q = new Map<CandyId, number>();
    for (const it of t.items) q.set(swap(it.c), (q.get(swap(it.c)) ?? 0) + it.q);
    return { at: t.at, items: [...q].map(([c, n]) => ({ c, q: n })) };
  });
  return { ...plan, candies: mine.slice(0, 3), plots: own.map((p) => ({ x: p.x, y: p.y, candy: p.candy })), trucks };
};

export const starsFor = (plan: RushPlan, filled: number): number => plan.stars.filter((s) => filled >= s).length;

export type RushResult = { day: string; trucks: number; total: number; coins: number; stars: number; reward: number; at: number };

/** Coins a rush adds to your own farm. */
export const rushReward = (coins: number, stars: number): number => Math.round(coins / 4) + stars * 5;

export type RushToday = {
  day: string;
  result: RushResult | null;
  streak: { cur: number; best: number };
  town: { players: number; trucks: number };
  top: { user: string; coins: number; trucks: number }[];
  /** Your place today (1 = best), once you have played. */
  rank: number | null;
};
