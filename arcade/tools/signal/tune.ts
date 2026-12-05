// npx tsx tools/signal/tune.ts [days]  -> checks variety and difficulty of generated flats.
import { addDays, makeRng } from '../../src/shared/core';
import { generatePlan } from '../../src/shared/signal/plan';
import { coverage, maxPossible, placeable, scoreOf, solveBest } from '../../src/shared/signal/signal';

const days = Number(process.argv[2] ?? 30);
let t0 = Date.now();
const rows: string[] = [];
let worstMs = 0;
for (let d = 0; d < days; d++) {
  const day = addDays('2026-12-01', d);
  const plan = generatePlan(day);
  const cells = placeable(plan);
  const t = Date.now();
  const best = solveBest(plan);
  const ms = Date.now() - t;
  worstMs = Math.max(worstMs, ms);
  // random play baseline
  const rng = makeRng('rand' + day);
  let sum = 0;
  let top = 0;
  const N = 300;
  const hist: number[] = [];
  for (let i = 0; i < N; i++) {
    const pl = rng.shuffle(cells).slice(0, plan.pieces.length);
    const s = scoreOf(plan, coverage(plan, pl));
    sum += s;
    hist.push(s);
    if (s >= best.score * 0.94) top++;
  }
  const max = maxPossible(plan);
  rows.push(
    `${day} ${plan.name.padEnd(34)} rooms=${String(plan.rooms.length).padStart(2)} floor=${String(plan.floor.filter(Boolean).length).padStart(2)} dev=${plan.devices.length} pieces=${plan.pieces.map((p) => p.power).join('/').padEnd(7)} best=${String(best.score).padStart(3)} (${Math.round((best.score / max) * 100)}% of max) ties=${String(best.ties).padStart(3)} rand=${Math.round((sum / N / best.score) * 100)}% rand>=94%:${Math.round((top / N) * 100)}% ${ms}ms`
  );
}
console.log(rows.join('\n'));
console.log(`total ${Date.now() - t0}ms, slowest solve ${worstMs}ms`);
