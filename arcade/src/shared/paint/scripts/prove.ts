// Proof script:  npx tsx src/shared/paint/scripts/prove.ts
// For every house drawing at every difficulty (and for the 60-day daily schedule) it
//   - generates the level, - solves it with the solver, - replays the solver's moves through
//   the public simulator, and - measures how two simulated players fare (a careless one and a
//   sensible greedy one), which is how we check difficulty is in a sensible band.
// Throws (non-zero exit) if any level is not proven solvable.
import { addDays, EPOCH, makeRng } from '../../core';
import { dailyDiff, dailyHouseFor } from '../daily';
import { generateLevelWithStats } from '../generator';
import { HOUSE } from '../house';
import { checkDrawing } from '../quality';
import { BAY_BASE, applyMove, cartCount, decodeCells, initSim, replay, runLap, type Level, type Sim } from '../sim';
import { solve } from '../solver';

type Bot = 'careless' | 'greedy';

/** Plays one game. Returns sends used, or -1 if it jammed. */
const play = (cells: number[], level: Level, bot: Bot, seed: string): number => {
  const rng = makeRng(seed);
  let sim: Sim = initSim(cells, level);
  for (let guard = 0; guard < 400 && sim.left > 0; guard++) {
    const full: number[] = [];
    const partial: number[] = [];
    const bayUseful: number[] = [];
    level.lanes.forEach((lane, l) => {
      const cart = lane[sim.heads[l]!];
      if (!cart) return;
      const leftover = runLap(cells, sim.painted.slice(), cart.color, cart.shots);
      (leftover === 0 ? full : partial).push(l);
    });
    sim.bay.forEach((cart, s) => {
      if (!cart) return;
      const leftover = runLap(cells, sim.painted.slice(), cart.color, cart.shots);
      if (leftover < cart.shots) bayUseful.push(BAY_BASE + s);
    });
    let move: number;
    if (bot === 'careless') {
      const all = [...full, ...partial, ...bayUseful];
      if (all.length === 0) return -1;
      move = rng.pick(all);
    } else if (full.length) move = rng.pick(full);
    else if (bayUseful.length) move = rng.pick(bayUseful);
    else if (partial.length) move = rng.pick(partial);
    else return -1;
    const r = applyMove(cells, level, sim, move);
    if (!r.ok || r.jam) return -1;
    sim = r.sim;
  }
  return sim.left === 0 ? sim.sends : -1;
};

const pct = (n: number, d: number): string => `${Math.round((100 * n) / Math.max(1, d))}%`.padStart(4);

type Row = { id: string; diff: number; carts: number; lanes: number; bay: number; par: number; swaps: number; ms: number; careless: number; greedy: number; greedyOver: number };

const prove = (id: string, cellsStr: string, diff: number): Row => {
  const cells = decodeCells(cellsStr);
  if (!cells) throw new Error(`${id}: undecodable`);
  const q = checkDrawing(cells);
  if (!q.ok) throw new Error(`${id}: fails our own quality check: ${q.problem}`);
  const t0 = Date.now();
  const { level, stats } = generateLevelWithStats(cells, diff);
  const ms = Date.now() - t0;
  const sol = solve(cells, level, { maxResends: 4, nodeBudget: 400000 });
  if (!sol.solved) throw new Error(`${id} d${diff}: solver found no solution`);
  const rep = replay(cells, level, sol.moves);
  if (!rep.valid || !rep.win) throw new Error(`${id} d${diff}: solver's moves do not replay to a win`);
  if (rep.sends !== level.par) throw new Error(`${id} d${diff}: par ${level.par} but best line is ${rep.sends}`);
  const shots = level.lanes.flat().reduce((n, c) => n + c.shots, 0);
  if (shots !== q.painted) throw new Error(`${id} d${diff}: carts carry ${shots} shots for ${q.painted} cells`);
  const TRIALS = 60;
  let careless = 0;
  let greedy = 0;
  let over = 0;
  for (let i = 0; i < TRIALS; i++) {
    if (play(cells, level, 'careless', `${id}:c:${i}`) > 0) careless++;
    const g = play(cells, level, 'greedy', `${id}:g:${i}`);
    if (g > 0) {
      greedy++;
      over += g - level.par;
    }
  }
  return {
    id, diff, carts: cartCount(level), lanes: level.lanes.length, bay: level.bay, par: level.par, swaps: stats.swaps, ms,
    careless: careless / TRIALS, greedy: greedy / TRIALS, greedyOver: greedy ? over / greedy : 0,
  };
};

const show = (r: Row): string =>
  `${r.id.padEnd(14)} d${r.diff}  carts ${String(r.carts).padStart(2)}  lanes ${r.lanes}  bay ${r.bay}  par ${String(r.par).padStart(2)} (+${r.par - r.carts})  swaps ${String(r.swaps).padStart(2)}  gen ${String(r.ms).padStart(4)}ms  careless wins ${pct(r.careless, 1)}  greedy wins ${pct(r.greedy, 1)}  greedy over par ${r.greedyOver.toFixed(1)}`;

const rows: Row[] = [];
console.log(`== every house drawing (${HOUSE.length}) at every difficulty ==`);
for (const h of HOUSE) for (const d of [1, 2, 3]) {
  const r = prove(h.id, h.cells, d);
  rows.push(r);
  console.log(show(r));
}

console.log('\n== the first 60 daily posts ==');
const seen = new Set<string>();
for (let i = 0; i < 60; i++) {
  const day = addDays(EPOCH, i);
  const h = dailyHouseFor(day);
  const d = dailyDiff(day);
  const r = prove(h.id, h.cells, d);
  seen.add(`${h.id}:${d}`);
  console.log(`${day}  ${show(r)}`);
}

const by = (d: number) => rows.filter((r) => r.diff === d);
const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);
console.log('\n== summary ==');
for (const d of [1, 2, 3]) {
  const g = by(d);
  console.log(
    `difficulty ${d}: ${g.length} levels, carts ${Math.min(...g.map((r) => r.carts))}-${Math.max(...g.map((r) => r.carts))} (avg ${avg(g.map((r) => r.carts)).toFixed(1)}), ` +
      `needs the bay in ${g.filter((r) => r.par > r.carts).length}, careless player wins ${pct(avg(g.map((r) => r.careless)), 1)}, ` +
      `greedy player wins ${pct(avg(g.map((r) => r.greedy)), 1)} and is ${avg(g.map((r) => r.greedyOver)).toFixed(1)} sends over par, slowest generation ${Math.max(...g.map((r) => r.ms))}ms`
  );
}
console.log(`\nALL ${rows.length} house levels and 60 dailies (${seen.size} distinct) proven solvable; solver lines replay to a win at par.`);
