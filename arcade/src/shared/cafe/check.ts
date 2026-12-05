// Generates 60 days of puzzles and proves each one is solvable, fair and varied.
//   npx tsx src/shared/cafe/check.ts
import { EPOCH, addDays, makeRng } from '../core';
import { generatePuzzle, solve } from './generate';
import { applyMove, newPlay, replay, starsFor } from './play';
import { TRAITS, type Cameo, type Puzzle } from './types';
import { evaluate, isSolved, wishText } from './wishes';

const DAYS = 60;
const problems: string[] = [];
const fail = (day: string, msg: string) => problems.push(`${day}: ${msg}`);

/** A careful but non-backtracking player: seats guests in a random order, never re-seats. */
const greedyEase = (p: Puzzle, runs: number): number => {
  const rng = makeRng(`ease:${p.day}`);
  let wins = 0;
  for (let r = 0; r < runs; r++) {
    const play = newPlay(p);
    for (const g of rng.shuffle(p.guests.map((x) => x.id))) {
      const free = rng.shuffle(p.scene.seats.map((s) => s.id).filter((s) => !play.seatOf.includes(s)));
      const good = free.find((s) => {
        const trial = play.seatOf.slice();
        trial[g] = s;
        return !evaluate(p, trial).guest.includes('bad');
      });
      applyMove(p, play, [g, good ?? free[0]!]);
    }
    if (play.solved && play.moves === p.guests.length) wins++;
  }
  return wins / runs;
};

const checkPuzzle = (p: Puzzle, label: string): void => {
  const n = p.guests.length;
  if (!isSolved(p, p.solution)) fail(label, 'hidden solution does not satisfy every wish');
  if (new Set(p.solution).size !== n) fail(label, 'hidden solution seats two guests on one seat');
  const flawless = replay(p, p.solution.map((s, g) => [g, s]));
  if (!flawless || !flawless.solved || flawless.moves !== n || starsFor(p, flawless.moves) !== 3) fail(label, 'replaying the solution is not a flawless win');
  const { solutions } = solve(p, 50);
  if (solutions.length < 1) fail(label, 'solver found no solution');
  for (const sol of solutions) if (!isSolved(p, sol)) fail(label, 'solver returned an invalid seating');
  if (p.guests.some((g) => g.wishes.length < 1 || g.wishes.length > 2)) fail(label, 'a guest has no wish or more than two');
  for (const g of p.guests) for (const w of g.wishes) if (/undefined|someone/.test(wishText(p, w))) fail(label, 'wish text is broken');
  const { seats, w, d } = p.scene;
  if (seats.length <= n) fail(label, `needs a spare seat (${seats.length} seats, ${n} guests)`);
  for (const a of seats) {
    if (Math.abs(a.x) > w / 2 - 0.3 || Math.abs(a.z) > d / 2 - 0.3) fail(label, `seat ${a.id} is off the board`);
    for (const b of seats) if (a.id < b.id && (a.x - b.x) ** 2 + (a.z - b.z) ** 2 < 0.85 * 0.85) fail(label, `seats ${a.id} and ${b.id} overlap`);
  }
  const looks = new Set(p.guests.map((g) => `${g.species}:${g.tint}`));
  if (looks.size !== n) fail(label, 'two guests share a shape and colour');
};

const rows: string[] = [];
const byTemplate: Record<string, number> = {};
const wishTypes: Record<string, number> = {};
const signatures = new Set<string>();
const castUse: Record<string, number> = {};
let prevTemplate = '';
let totalMs = 0;
let worstMs = 0;
const eases: number[] = [];

for (let i = 0; i < DAYS; i++) {
  const day = addDays(EPOCH, i);
  const t0 = performance.now();
  const p = generatePuzzle(day);
  const ms = performance.now() - t0;
  totalMs += ms;
  worstMs = Math.max(worstMs, ms);
  if (JSON.stringify(p) !== JSON.stringify(generatePuzzle(day))) fail(day, 'not deterministic');
  checkPuzzle(p, day);
  if (p.scene.template === prevTemplate) fail(day, 'same scene two days running');
  prevTemplate = p.scene.template;
  byTemplate[p.scene.template] = (byTemplate[p.scene.template] ?? 0) + 1;
  for (const g of p.guests) {
    castUse[g.name] = (castUse[g.name] ?? 0) + 1;
    for (const w of g.wishes) wishTypes[w.t] = (wishTypes[w.t] ?? 0) + 1;
  }
  signatures.add(`${p.scene.template}/${p.scene.variant}/${p.scene.seats.map((s) => `${s.x},${s.z},${s.tags.join('+')}`).join('|')}`);
  const ease = greedyEase(p, 200);
  eases.push(ease);
  const wishes = p.guests.reduce((a, g) => a + g.wishes.length, 0);
  rows.push(
    `${day} ${p.scene.template.padEnd(6)} ${p.scene.variant.padEnd(5)} ${p.difficulty.padEnd(6)} guests ${p.guests.length} seats ${String(p.scene.seats.length).padStart(2)} wishes ${String(wishes).padStart(2)} solutions ${String(p.solutionCount).padStart(2)} careless-win ${(ease * 100).toFixed(0).padStart(3)}%  ${ms.toFixed(0).padStart(3)}ms  ${p.scene.title}`
  );
}

// Player-made guests: every portable wish, in every scene of the first 8 days.
let cameoRuns = 0;
let cameoHonoured = 0;
for (let i = 0; i < 8; i++) {
  const day = addDays(EPOCH, i);
  for (let t = 0; t < TRAITS.length; t += 2) {
    const cameos: Cameo[] = [
      { name: 'Zed', species: 'mochi', tint: 1, acc: 2, trait: TRAITS[t]!, by: 'alice' },
      { name: 'Quill', species: 'tofu', tint: 0, acc: 3, trait: TRAITS[t + 1]!, by: 'bob' },
    ];
    const p = generatePuzzle(day, cameos);
    checkPuzzle(p, `${day}+cameos(${TRAITS[t]},${TRAITS[t + 1]})`);
    for (const c of cameos) {
      cameoRuns++;
      const g = p.guests.find((x) => x.by === c.by);
      if (!g) fail(day, `cameo ${c.name} missing from the cast`);
      else if (g.wishes.length === 1) cameoHonoured++;
    }
    if (JSON.stringify(p) !== JSON.stringify(generatePuzzle(day, cameos))) fail(day, 'cameo puzzle not deterministic');
  }
}

console.log(rows.join('\n'));
console.log('\nScenes:', byTemplate);
console.log('Distinct seat layouts:', signatures.size, 'of', DAYS);
console.log('Wish mix:', wishTypes);
console.log('House cast appearances (min/max):', Math.min(...Object.values(castUse)), '/', Math.max(...Object.values(castUse)), `(${Object.keys(castUse).length} characters used)`);
console.log('Careless-win rate: avg', ((eases.reduce((a, b) => a + b, 0) / eases.length) * 100).toFixed(0) + '%', 'max', (Math.max(...eases) * 100).toFixed(0) + '%');
console.log('Generation time: avg', (totalMs / DAYS).toFixed(1), 'ms, worst', worstMs.toFixed(0), 'ms');
console.log(`Cameo puzzles: ${cameoRuns / 2} generated, ${cameoHonoured}/${cameoRuns} cameo wishes kept as chosen`);
if (problems.length) {
  console.log(`\nFAILED (${problems.length}):\n` + problems.join('\n'));
  throw new Error('cafe check failed');
}
console.log(`\nOK: all ${DAYS} days solvable, deterministic and flawless-replayable.`);
