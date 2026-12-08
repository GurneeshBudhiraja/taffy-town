import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyAll, newFarm, type Stamped } from './rules';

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

test('basket candy fades while playing, but leaving puts it away', () => {
  const f = newFarm('u1', T0);
  let r = applyAll(f, [
    { t: 'plant', i: 0, at: at(0) },
    { t: 'water', i: 0, at: at(0) },
    { t: 'harvest', i: 0, at: at(11) },
  ]);
  const ticks: Stamped[] = [];
  for (let s = 1; s <= 60; s++) ticks.push({ t: 'tick', dt: 1, at: at(11 + s) });
  r = applyAll(r.farm, ticks);
  assert.ok(r.farm.basket[0]!.f < 1 && r.farm.basket[0]!.f >= 0.5);
  r = applyAll(r.farm, [{ t: 'away', at: at(80) }]);
  assert.equal(r.farm.basket.length, 0);
  assert.equal(r.farm.pantry.lollipop, 1);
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
