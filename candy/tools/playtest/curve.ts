// A quick look at the difficulty curve: a bot with a human tap budget plays the real rules non-stop
// and prints, per ten minutes, the level, vans loaded and lost, candy melted and coins.
// A design aid only (the real playtests are played through the screen): npx tsx tools/playtest/curve.ts [tapsPerSecond] [minutes]
import { CANDIES, CANDY, plotPrice, type CandyId } from '../../src/shared/farm/candies';
import { nextLot } from '../../src/shared/farm/land';
import { canFill, isRipe, level, newFarm, step, type Action, type Farm, type FarmEvent } from '../../src/shared/farm/rules';

const TAPS = Number(process.argv[2] ?? 0.6);
const MINUTES = Number(process.argv[3] ?? 180);
const SPARE = Number(process.argv[4] ?? 3);
let now = Date.parse('2026-12-08T10:00:00Z');
const f: Farm = newFarm('curve', now);
let budget = 0;
const ev: FarmEvent[] = [];
const act = (a: Action, cost = 1): boolean => {
  if (budget < cost) return false;
  const before = ev.length;
  step(f, a, now, ev);
  if (ev.slice(before).some((e) => e.e === 'rejected')) return false;
  budget -= cost;
  return true;
};
const rows: string[] = [];
let last = { delivered: 0, missed: 0, melted: 0 };
const levelAt: Record<number, number> = {};
const unlockAt: Record<string, number> = {};
let idleS = 0;
for (let s = 1; s <= MINUTES * 60; s++) {
  now += 1000;
  budget = Math.min(6, budget + TAPS);
  step(f, { t: 'tick', dt: 1 }, now, ev);
  const lv = level(f);
  levelAt[lv] ??= s;
  // One thing at a time, most urgent first; a costly move (a shop visit) waits until there are taps for it.
  const todo: { a: Action; cost: number; done?: () => void }[] = [];
  // Sow what the waiting vans ask for, plus a few spare of each candy: not every plot every time.
  const sown = new Map<CandyId, number>();
  const wants = (c: CandyId): number => {
    const asked = f.trucks.reduce((n, t) => n + (t.items.find((it) => it.c === c)?.q ?? 0), 0);
    const coming = f.plots.filter((p) => p.candy === c && p.stage !== 'empty').length + (sown.get(c) ?? 0);
    const left = asked + SPARE - (f.pantry[c] ?? 0) - coming;
    if (left > 0) sown.set(c, (sown.get(c) ?? 0) + 1);
    return left;
  };
  for (const t of f.trucks) if (canFill(f, t)) todo.push({ a: { t: 'deliver', id: t.id }, cost: 2 });
  f.plots.forEach((p, i) => {
    if (isRipe(p, now)) todo.push({ a: { t: 'harvest', i }, cost: 1 });
  });
  f.plots.forEach((p, i) => {
    if (p.stage === 'dry') todo.push({ a: { t: 'water', i }, cost: 1 });
    else if (p.stage === 'empty' && (f.seeds[p.candy] ?? 0) > 0 && wants(p.candy) > 0) todo.push({ a: { t: 'plant', i }, cost: 1 });
  });
  const bare = f.plots.find((p) => p.stage === 'empty' && (f.seeds[p.candy] ?? 0) < 1 && wants(p.candy) > 0 && f.coins >= CANDY[p.candy].seed * 5);
  if (bare) todo.push({ a: { t: 'buySeeds', c: bare.candy, n: 5 }, cost: 3 });
  for (const c of CANDIES) if ((f.pantry[c.id] ?? 0) > 10) todo.push({ a: { t: 'sellCoop', c: c.id, n: (f.pantry[c.id] ?? 0) - 6 }, cost: 4 });
  const nextCandy = CANDIES.find((c) => !f.unlocked.includes(c.id) && lv >= c.level);
  if (nextCandy && f.coins >= nextCandy.unlock + 20) todo.push({ a: { t: 'unlock', c: nextCandy.id }, cost: 4, done: () => (unlockAt[nextCandy.id] = s) });
  else if (!nextCandy || f.coins >= nextCandy.unlock * 1.6) {
    const lot = nextLot(f.plots);
    if (lot && f.coins >= plotPrice(f.plots.length + 1) + 30) {
      const c = f.unlocked.map((c) => ({ c, n: f.plots.filter((p) => p.candy === c).length })).sort((a, b) => a.n - b.n)[0]!.c as CandyId;
      todo.push({ a: { t: 'buyPlot', x: lot.x, y: lot.y, c }, cost: 5 });
    }
  }
  const first = todo[0];
  const did = !!first && act(first.a, first.cost);
  if (did) first.done?.();
  if (!first) idleS++;
  if (s % 600 === 0) {
    const d = f.stats;
    const stock = Object.values(f.pantry).reduce((a, b) => a + (b ?? 0), 0);
    rows.push(
      `${String(s / 60).padStart(4)} min  L${String(lv).padEnd(2)} plots ${String(f.plots.length).padStart(2)}  loaded ${String(d.delivered - last.delivered).padStart(2)}  lost ${String(d.missed - last.missed).padStart(2)}  melted ${String(d.melted - last.melted).padStart(2)}  coins ${String(f.coins).padStart(5)}  pantry ${String(stock).padStart(3)}  waiting ${f.trucks.length}  idle ${Math.round(idleS / 6)}%`,
    );
    last = { delivered: d.delivered, missed: d.missed, melted: d.melted };
    idleS = 0;
  }
}
console.log(`taps/s ${TAPS}`);
console.log(rows.join('\n'));
console.log('level reached at (min):', Object.entries(levelAt).map(([l, s]) => `L${l}:${Math.round(s / 60)}`).join(' '));
console.log('unlocked at (min):', Object.entries(unlockAt).map(([c, s]) => `${c}:${Math.round(s / 60)}`).join(' '));
console.log('xp', f.xp, 'candies', f.unlocked.length, 'vans', f.stats.delivered, 'lost', f.stats.missed, 'melted', f.stats.melted);
