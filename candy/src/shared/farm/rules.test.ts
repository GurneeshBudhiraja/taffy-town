import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nextLot } from './land';
import { applyAll, newDay, newFarm, newRushFarm, vanUnit, type Farm, type Stamped } from './rules';
import { rushPlan, rushPlanFor } from './rush';
import { TRUCK_MARKUP } from './candies';
import { todayPrice } from './market';

const T0 = Date.parse('2026-12-07T10:00:00Z');
const at = (s: number) => T0 + s * 1000;

test('new farm: four plots, seeds, and a truck already waiting for two lollipops', () => {
  const f = newFarm('u1', T0);
  assert.equal(f.plots.length, 4);
  assert.equal(f.trucks.length, 1);
  assert.deepEqual(f.trucks[0]!.items, [{ c: 'lollipop', q: 2 }]);
});

test('plant, water, wait 10 s, harvest, store, deliver: coins and xp go up', () => {
  const f = newFarm('u1', T0);
  const acts: Stamped[] = [
    { t: 'plant', i: 0, at: at(1) },
    { t: 'plant', i: 1, at: at(1) },
    { t: 'water', i: 0, at: at(2) },
    { t: 'water', i: 1, at: at(2) },
    { t: 'harvest', i: 0, at: at(8) }, // too early
    { t: 'harvest', i: 0, at: at(12) },
    { t: 'harvest', i: 1, at: at(12) },
    { t: 'store', at: at(13) },
    { t: 'deliver', id: 1, at: at(14) },
  ];
  const { farm, events } = applyAll(f, acts);
  assert.equal(events.filter((e) => e.e === 'rejected').length, 1);
  assert.equal(farm.trucks.find((t) => t.id === 1), undefined);
  assert.ok(farm.coins > 20);
  assert.equal(farm.xp, 2);
});

test('trucks keep arriving in real time while away, but only fill the gate', () => {
  const f = newFarm('u1', T0);
  const { farm } = applyAll(f, [{ t: 'store', at: at(60 * 60) }]);
  assert.equal(farm.trucks.length, 3);
});

test('truck patience only runs while playing; it drives off when it runs out', () => {
  const f = newFarm('u1', T0);
  f.stats.delivered = 1; // past the first van, when the clock starts to count
  const wait = f.trucks[0]!.waitMax;
  // An hour away: the first truck is still there.
  let r = applyAll(f, [{ t: 'store', at: at(3600) }]);
  assert.ok(r.farm.trucks.some((t) => t.id === 1));
  const ticks: Stamped[] = [];
  for (let s = 0; s <= wait + 2; s++) ticks.push({ t: 'tick', dt: 1, at: at(3600 + s) });
  r = applyAll(r.farm, ticks);
  assert.ok(!r.farm.trucks.some((t) => t.id === 1));
  assert.ok(r.events.some((e) => e.e === 'truckLeft' && e.id === 1));
});

test('a ripe crop melts only after enough play time, never while away', () => {
  const f = newFarm('u1', T0);
  f.stats.delivered = 1;
  let r = applyAll(f, [
    { t: 'plant', i: 0, at: at(0) },
    { t: 'water', i: 0, at: at(0) },
  ]);
  // Away for a day: still there.
  r = applyAll(r.farm, [{ t: 'tick', dt: 1, at: at(86400) }]);
  assert.equal(r.farm.plots[0]!.stage, 'growing');
  const ticks: Stamped[] = [];
  for (let s = 1; s <= 50; s++) ticks.push({ t: 'tick', dt: 1, at: at(86400 + s) });
  r = applyAll(r.farm, ticks);
  assert.equal(r.farm.plots[0]!.stage, 'empty');
  assert.ok(r.events.some((e) => e.e === 'melted'));
});

test('on your own farm picked candy goes straight to the pantry, and an old basket goes with it', () => {
  const f = newFarm('u1', T0);
  // A save from before this rule: something still in the basket.
  f.basket = [{ c: 'gumdrop', f: 0.7 }];
  const r = applyAll(f, [
    { t: 'plant', i: 0, at: at(0) },
    { t: 'water', i: 0, at: at(0) },
    { t: 'harvest', i: 0, at: at(11) },
  ]);
  assert.equal(r.farm.basket.length, 0);
  assert.equal(r.farm.pantry.lollipop, 1);
  assert.equal(r.farm.pantry.gumdrop, 1);
});

test('buying land needs a neighbouring plot and enough coins', () => {
  const f = newFarm('u1', T0);
  f.coins = 100;
  const r = applyAll(f, [
    { t: 'buyPlot', x: 5, y: 5, c: 'lollipop', at: at(1) },
    { t: 'buyPlot', x: 2, y: 0, c: 'gumdrop', at: at(1) },
  ]);
  assert.equal(r.farm.plots.length, 5);
  assert.equal(r.events.filter((e) => e.e === 'rejected').length, 1);
});

test('the same farm and actions give the same trucks (client and server agree)', () => {
  const a = applyAll(newFarm('same', T0), [{ t: 'store', at: at(400) }]).farm;
  const b = applyAll(newFarm('same', T0), [{ t: 'store', at: at(400) }]).farm;
  assert.deepEqual(a.trucks, b.trucks);
});

test('daily rush: same day gives the same plan, and trucks only come from the plan', async () => {
  const { rushPlan } = await import('./rush');
  const { newRushFarm, applyAll: run } = await import('./rules');
  assert.deepEqual(rushPlan('2026-12-08'), rushPlan('2026-12-08'));
  assert.notDeepEqual(rushPlan('2026-12-08').trucks, rushPlan('2026-12-09').trucks);
  const start = Date.parse('2026-12-08T10:00:00Z');
  const f = newRushFarm('2026-12-08', start);
  const r = run(f, [{ t: 'store', at: start + 60_000 }]);
  const due = rushPlan('2026-12-08').trucks.filter((t) => t.at <= 60).length;
  assert.equal(r.farm.stats.trucks + r.farm.stats.missed, due);
  // Nothing counts after the rush ends.
  const late = run(r.farm, [{ t: 'plant', i: 0, at: start + 200_000 }]);
  assert.ok(late.events.some((e) => e.e === 'rejected'));
});

test('before the first van is loaded (the tour), nothing is lost to the clock', () => {
  const f = newFarm('u1', T0);
  let r = applyAll(f, [
    { t: 'plant', i: 0, at: at(0) },
    { t: 'water', i: 0, at: at(0) },
  ]);
  const ticks: Stamped[] = [];
  for (let s = 1; s <= 600; s++) ticks.push({ t: 'tick', dt: 1, at: at(s) });
  r = applyAll(r.farm, ticks);
  assert.ok(r.farm.trucks.some((t) => t.id === 1), 'the first van is still waiting after 10 minutes');
  assert.equal(r.farm.plots[0]!.stage, 'growing', 'the ripe lollipop has not melted');
  assert.equal(r.farm.stats.missed + r.farm.stats.melted, 0);
});

test('skipping a van sends it away unpaid: no coins, no candy taken, nothing counted as delivered', () => {
  const t0 = 1_000_000;
  const f = newFarm('skip', t0);
  // Enough candy in the pantry to fill the waiting van, so a skip could not be mistaken for a delivery.
  f.pantry = { lollipop: 5 };
  const van = f.trucks[0]!;
  const before = { coins: f.coins, pantry: f.pantry.lollipop, delivered: f.stats.delivered, xp: f.xp };
  const { farm, events } = applyAll(f, [{ t: 'dismiss', id: van.id, at: t0 + 1000 }]);
  assert.equal(farm.trucks.some((x) => x.id === van.id), false);
  assert.equal(farm.coins, before.coins);
  assert.equal(farm.pantry.lollipop, before.pantry);
  assert.equal(farm.stats.delivered, before.delivered);
  assert.equal(farm.xp, before.xp);
  assert.equal(events.some((e) => e.e === 'delivered'), false);
});

test('a plot keeps the candy it was bought for', () => {
  const t0 = 1_000_000;
  const f = newFarm('fixed', t0);
  const was = f.plots[0]!.candy;
  const other = was === 'lollipop' ? 'gumdrop' : 'lollipop';
  const { farm, events } = applyAll(f, [{ t: 'setCandy', i: 0, c: other, at: t0 + 1000 }]);
  assert.equal(farm.plots[0]!.candy, was);
  assert.equal(events.some((e) => e.e === 'rejected'), true);
});

// ---- Van orders that fit the farm, and what comes with a new candy or plot

const late = (): Farm => {
  const f = newFarm('late', T0);
  f.xp = 400; // level 9: three kinds of candy per van
  f.coins = 5000;
  f.stats.delivered = 50;
  f.unlocked = ['lollipop', 'gumdrop', 'cane', 'licorice', 'caramel'];
  f.plots = [
    { x: 0, y: 0, candy: 'lollipop', stage: 'empty' },
    { x: 1, y: 0, candy: 'gumdrop', stage: 'empty' },
    { x: 0, y: 1, candy: 'cane', stage: 'empty' },
    { x: 1, y: 1, candy: 'licorice', stage: 'empty' },
    { x: 2, y: 0, candy: 'caramel', stage: 'empty' },
  ];
  f.trucks = [];
  f.nextTruckAt = T0;
  return f;
};

test('waiting vans never ask for more slow candy than its plots can keep up with', () => {
  let f = late();
  // Two hours of vans arriving with nobody loading them (they give up and others come).
  for (let s = 1; s <= 7200; s += 1) {
    f = applyAll(f, [{ t: 'tick', dt: 1, at: at(s) }]).farm;
    for (const c of ['licorice', 'caramel'] as const) {
      const asked = f.trucks.reduce((n, t) => n + (t.items.find((it) => it.c === c)?.q ?? 0), 0);
      assert.ok(asked <= 1, `${asked} ${c} asked for at ${s}s with one plot and none stored`);
    }
  }
  assert.ok(f.stats.trucks > 20);
});

test('stored candy makes room for bigger orders of it', () => {
  let f = late();
  f.pantry = { caramel: 6 };
  let most = 0;
  for (let s = 1; s <= 3600; s += 1) {
    f = applyAll(f, [{ t: 'tick', dt: 1, at: at(s) }]).farm;
    most = Math.max(most, f.trucks.reduce((n, t) => n + (t.items.find((it) => it.c === 'caramel')?.q ?? 0), 0));
  }
  assert.ok(most >= 2, `at most ${most} caramel apples asked for with six stored`);
});

test('vans do not ask for a candy the player has no seeds, stock or coins for', () => {
  let f = late();
  f.coins = 5; // a caramel apple seed costs 18, a licorice seed 10
  f.seeds = { lollipop: 5, gumdrop: 5, cane: 5 };
  for (let s = 1; s <= 1800; s += 1) {
    f = applyAll(f, [{ t: 'tick', dt: 1, at: at(s) }]).farm;
    for (const t of f.trucks) for (const it of t.items) assert.ok(it.c !== 'caramel' && it.c !== 'licorice', `a van asked for ${it.c}`);
  }
});

test('a van whose order is already in the pantry does not wait as long as one that must be grown', () => {
  const a = late();
  a.unlocked = ['licorice'];
  a.plots = [{ x: 0, y: 0, candy: 'licorice', stage: 'empty' }];
  const b = structuredClone(a);
  b.pantry = { licorice: 9 };
  const ta = applyAll(a, [{ t: 'tick', dt: 1, at: at(1) }]).farm.trucks[0]!;
  const tb = applyAll(b, [{ t: 'tick', dt: 1, at: at(1) }]).farm.trucks[0]!;
  assert.ok(ta.waitMax > 240, `grown from scratch: waits ${ta.waitMax}s`);
  assert.ok(tb.waitMax < ta.waitMax);
  assert.ok(tb.waitMax >= 75);
});

test('unlocking a candy gives its first plot and three seeds; a bought plot comes with two seeds', () => {
  const f = newFarm('unlock', T0);
  f.xp = 30;
  f.coins = 500;
  let r = applyAll(f, [{ t: 'unlock', c: 'cane', at: at(1) }]);
  assert.equal(r.farm.plots.length, 5);
  assert.equal(r.farm.plots[4]!.candy, 'cane');
  assert.equal(r.farm.seeds.cane, 3);
  assert.equal(r.farm.coins, 500 - 40);
  const lot = nextLot(r.farm.plots)!;
  r = applyAll(r.farm, [{ t: 'buyPlot', x: lot.x, y: lot.y, c: 'cane', at: at(2) }]);
  assert.equal(r.farm.plots.length, 6);
  assert.equal(r.farm.seeds.cane, 5);
});

test('an empty road brings the next van within ten seconds (after the first van has been loaded)', () => {
  const f = newFarm('road', T0);
  f.stats.delivered = 1;
  f.trucks = [];
  f.nextTruckAt = at(55);
  let r = applyAll(f, [{ t: 'tick', dt: 1, at: at(1) }]);
  assert.equal(r.farm.trucks.length, 0);
  assert.ok(r.farm.nextTruckAt <= at(11) && r.farm.nextTruckAt > at(1));
  r = applyAll(r.farm, [{ t: 'tick', dt: 1, at: at(12) }]);
  assert.equal(r.farm.trucks.length, 1);
  // During Granny's first tour (nothing loaded yet) the road keeps its own pace.
  const g = newFarm('tour', T0);
  g.trucks = [];
  g.nextTruckAt = at(55);
  assert.equal(applyAll(g, [{ t: 'tick', dt: 1, at: at(1) }]).farm.nextTruckAt, at(55));
});

test('a jar holds only so much: candy picked when it is full is sold to the Co-op at once', () => {
  const f = newFarm('jar', T0);
  f.stats.delivered = 1;
  f.pantry = { lollipop: 5 };
  f.coins = 0;
  f.plots[0] = { x: 0, y: 0, candy: 'lollipop', stage: 'growing', readyAt: at(-1) };
  f.plots[1] = { x: 1, y: 0, candy: 'lollipop', stage: 'growing', readyAt: at(-1) };
  const r = applyAll(f, [
    { t: 'harvest', i: 0, at: at(1) },
    { t: 'harvest', i: 1, at: at(2) },
  ]);
  assert.equal(r.farm.pantry.lollipop, 6, 'a level 1 jar holds 6');
  assert.equal(r.farm.coins, 2, 'the seventh lollipop went to the Co-op for half its price');
  assert.ok(r.events.some((e) => e.e === 'soldCoop' && e.full && e.n === 1));
});

test('the Candy of the Day: free seeds on a new day, vans pay double, royalties counted, leftovers sold at full price', () => {
  const f = newFarm('u1', T0);
  const cotd = { day: '2026-12-08', name: 'Fizzy Moon Drops', by: 'maplesyrup', recipe: { mix: ['lollipop' as const], colors: ['#ff5c8a', '#ffffff'] as [string, string], pattern: 'solid' as const, name: [0, 0, 0] as [number, number, number] } };
  newDay(f, true, cotd, T0);
  assert.equal(f.seeds.special, 3);
  assert.ok(f.unlocked.includes('special'));
  assert.equal(f.cotd?.name, 'Fizzy Moon Drops');
  // Twice what the same candy would pay otherwise.
  assert.equal(vanUnit(f, 'special'), todayPrice(f.mult, 'special') * TRUCK_MARKUP * 2);
  // Loading a van with it counts the crates (for the inventor's royalties).
  f.pantry.special = 2;
  f.trucks = [{ id: 1, items: [{ c: 'special', q: 2 }], pay: 10, wait: 100, waitMax: 100 }];
  const { farm: g } = applyAll(f, [{ t: 'deliver', id: 1, at: at(1) }]);
  assert.equal(g.stats.special, 2);
  // The next day: what is left in the jar is bought at full price, and the new day's seeds arrive.
  g.pantry.special = 3;
  const coins = g.coins;
  newDay(g, true, { ...cotd, day: '2026-12-09', name: 'Sunny Cloud Bites' }, at(2));
  assert.equal(g.pantry.special, 0);
  assert.equal(g.coins, coins + 3 * todayPrice(g.mult, 'special'));
  assert.equal(g.sales[0]?.buyer, '#coop');
  // Seeds not sown carry over (they are "Candy of the Day" seeds, whatever today's candy is), plus today's three.
  assert.equal(g.seeds.special, 6);
  // A day with no Candy of the Day: it cannot be sown, but the plots keep their candy.
  newDay(g, true, null, at(3));
  assert.ok(!g.unlocked.includes('special'));
  assert.equal(g.cotd, undefined);
});

test('the Daily Rush on your own land: your plots, and vans that only ask for what they grow, at the day\'s moments', () => {
  const own = [
    { x: 0, y: 0, candy: 'lollipop' as const },
    { x: 1, y: 0, candy: 'lollipop' as const },
    { x: 0, y: 1, candy: 'cotton' as const },
  ];
  const f = newRushFarm('2026-12-08', T0, own);
  assert.deepEqual(f.plots.map((p) => [p.x, p.y, p.candy, p.stage]), [[0, 0, 'lollipop', 'empty'], [1, 0, 'lollipop', 'empty'], [0, 1, 'cotton', 'empty']]);
  const plan = rushPlanFor('2026-12-08', own);
  for (const t of plan.trucks) for (const it of t.items) assert.ok(['lollipop', 'cotton'].includes(it.c));
  // The same number of vans at the same seconds as everyone's.
  assert.deepEqual(plan.trucks.map((t) => t.at), rushPlan('2026-12-08').trucks.map((t) => t.at));
  // Replaying the same actions gives the same farm (what the server checks).
  const acts: Stamped[] = [{ t: 'plant', i: 0, at: at(1) }, { t: 'water', i: 0, at: at(2) }];
  assert.deepEqual(applyAll(newRushFarm('2026-12-08', T0, own), acts).farm.plots, applyAll(newRushFarm('2026-12-08', T0, own), acts).farm.plots);
});
