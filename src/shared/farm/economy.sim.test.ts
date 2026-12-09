// Edge cases found while stress-testing the economy (see tools/sim/economy.ts).
// Tests marked skip describe a real problem in the current rules; they fail today on purpose.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CANDIES, CANDY, LEVEL_XP, levelFor, meltAfter, plotPrice, type CandyId } from './candies';
import { applyAll, catchUp, have, newFarm, newRushFarm, tipFor, type Action, type Farm, type Stamped } from './rules';
import { rushPlan, starsFor } from './rush';

const T0 = Date.parse('2026-12-07T10:00:00Z');
const at = (s: number) => T0 + s * 1000;
const run = (f: Farm, acts: (Action & { s: number })[]) => applyAll(f, acts.map(({ s, ...a }) => ({ ...a, at: at(s) }) as Stamped));

const broke = (): Farm => {
  const f = newFarm('broke', T0);
  f.coins = 0;
  f.seeds = {};
  f.pantry = {};
  f.basket = [];
  f.trucks = [];
  f.plots = f.plots.map(({ x, y, candy }) => ({ x, y, candy, stage: 'empty' as const }));
  return f;
};

test('broke farm (0 coins, 0 seeds, nothing growing, nothing stored): Granny leaves seeds, so planting works', () => {
  const r = run(broke(), [{ t: 'plant', i: 0, s: 1 }]);
  assert.ok(r.events.some((e) => e.e === 'gift'));
  assert.equal(r.events.filter((e) => e.e === 'rejected').length, 0);
  assert.equal(r.farm.plots[0]!.stage, 'dry');
});

// Fixed: a farm with no coins, no seeds, no crops and no crates used to have no way back (rules.ts rescue()).
test('a broke farm gets a way to start again (free seeds or similar)', () => {
  const r = run(broke(), [{ t: 'seen', s: 1 }]);
  assert.ok((r.farm.seeds.lollipop ?? 0) > 0 || r.farm.coins >= CANDY.lollipop.seed);
});

test('deliver takes pantry crates first, then the freshest basket crates', () => {
  const f = newFarm('pantry', T0);
  f.trucks = [{ id: 99, items: [{ c: 'lollipop', q: 2 }], pay: 10, wait: 0.0001, waitMax: 100 }];
  f.pantry = { lollipop: 1 };
  f.basket = [
    { c: 'lollipop', f: 0.6 },
    { c: 'lollipop', f: 0.9 },
    { c: 'gumdrop', f: 1 },
  ];
  const r = run(f, [{ t: 'deliver', id: 99, s: 0 }]);
  assert.equal(r.farm.pantry.lollipop, 0);
  assert.deepEqual(r.farm.basket, [
    { c: 'lollipop', f: 0.6 },
    { c: 'gumdrop', f: 1 },
  ]);
  const unit = CANDY.lollipop.price * 1.25;
  const ev = r.events.find((e) => e.e === 'delivered');
  assert.ok(ev && ev.e === 'delivered');
  assert.equal(ev.coins, Math.round(unit + unit * 0.9) + 0);
  assert.equal(r.farm.xp, 2);
});

test('a crop that ripens while away gets its full melt time when the player comes back', () => {
  const f = newFarm('melt', T0);
  f.stats.delivered = 1;
  let r = run(f, [
    { t: 'plant', i: 0, s: 0 },
    { t: 'water', i: 0, s: 0 },
  ]);
  const ticks: Stamped[] = [];
  const back = 3 * 3600;
  for (let s = 1; s <= 44; s++) ticks.push({ t: 'tick', dt: 1, at: at(back + s) });
  r = applyAll(r.farm, ticks);
  assert.equal(r.farm.plots[0]!.stage, 'growing', 'still there after 43 s of play (level 1 melt is 45 s)');
  assert.equal(meltAfter(1, CANDY.lollipop.grow), 45);
  r = applyAll(r.farm, [
    { t: 'tick', dt: 1, at: at(back + 45) },
    { t: 'tick', dt: 1, at: at(back + 46) },
  ]);
  assert.equal(r.farm.plots[0]!.stage, 'empty');
  assert.equal(r.farm.stats.melted, 1);
});

test('melt timers: never shorter than 20 s, and every candy gets at least one grow time to pick', () => {
  for (const lv of [1, 4, 8, 11]) for (const c of CANDIES) assert.ok(meltAfter(lv, c.grow) >= Math.max(20, c.grow));
});

test('leaving puts the basket in the pantry; leaving with an empty basket does nothing', () => {
  const f = newFarm('away', T0);
  f.basket = [
    { c: 'gumdrop', f: 0.5 },
    { c: 'gumdrop', f: 0.7 },
  ];
  let r = run(f, [{ t: 'away', s: 1 }]);
  assert.equal(r.farm.pantry.gumdrop, 2);
  assert.deepEqual(r.farm.basket, []);
  assert.ok(r.events.some((e) => e.e === 'stored' && e.auto && e.n === 2));
  r = run(r.farm, [{ t: 'away', s: 2 }]);
  assert.equal(r.events.filter((e) => e.e === 'stored').length, 0);
});

test('land: price grows 30% per plot, charged for the plot you are buying; diagonal land is refused', () => {
  assert.deepEqual([5, 6, 7, 8, 10, 15, 20].map(plotPrice), [26, 34, 44, 57, 97, 358, 1331]);
  const f = newFarm('land', T0);
  f.coins = 1000;
  const r = run(f, [
    { t: 'buyPlot', x: 2, y: 2, c: 'lollipop', s: 1 }, // diagonal only
    { t: 'buyPlot', x: 2, y: 0, c: 'lollipop', s: 1 },
    { t: 'buyPlot', x: 2, y: 1, c: 'gumdrop', s: 1 },
    { t: 'buyPlot', x: 2, y: 1, c: 'gumdrop', s: 1 }, // taken
    { t: 'buyPlot', x: 3, y: 0, c: 'cane', s: 1 }, // locked candy
  ]);
  assert.equal(r.farm.plots.length, 6);
  assert.equal(r.farm.coins, 1000 - plotPrice(5) - plotPrice(6));
  assert.equal(r.events.filter((e) => e.e === 'rejected').length, 3);
});

test('trucks only ask for candy that is unlocked and set on at least one plot (fuzzed over levels)', () => {
  for (let k = 0; k < 60; k++) {
    const lv = 1 + (k % 11);
    const f = newFarm(`fuzz${k}`, T0);
    f.xp = LEVEL_XP[lv - 1]!;
    f.unlocked = CANDIES.filter((c) => c.level <= lv).map((c) => c.id);
    // Only some unlocked candies are actually planted.
    const onPlots = f.unlocked.filter((_, j) => j % 2 === 0);
    f.plots = onPlots.map((c, j) => ({ x: j, y: 0, candy: c, stage: 'empty' as const }));
    f.trucks = [];
    const { farm } = run(f, [{ t: 'seen', s: 3600 }]);
    assert.ok(farm.trucks.length > 0);
    for (const t of farm.trucks)
      for (const it of t.items) {
        assert.ok(farm.unlocked.includes(it.c), `L${lv}: ${it.c} is locked`);
        assert.ok(onPlots.includes(it.c), `L${lv}: ${it.c} is on no plot`);
        assert.ok(it.q >= 1 && Number.isInteger(it.q));
      }
  }
});

// BUG (annoying, L4+ and worst at L8+): a truck's patience is slack * (slowest grow + 6 * crates)
// (rules.ts:176), but it may ask for several crates of a candy the farm grows on one plot, which takes
// ceil(q / plots) grow cycles. With one plot of the newest candy, 19-28% of L8+ trucks cannot be filled
// from scratch (tools/sim/economy.ts, section 5). Suggested fix: base waitMax on
// max over items of ceil((q) / plotsOf(c)) * grow(c), or cap q per item to what its plots can grow in time.
test('every truck can be grown from scratch in time with the plots the farm has', () => {
  const f = newFarm('feasible', T0);
  f.xp = LEVEL_XP[7]!; // level 8
  f.unlocked = CANDIES.filter((c) => c.level <= 8).map((c) => c.id);
  f.plots = f.unlocked.flatMap((c, k) => (k === f.unlocked.length - 1 ? [c] : [c, c]).map((x, j) => ({ x: k, y: j, candy: x as CandyId, stage: 'empty' as const })));
  for (let k = 0; k < 100; k++) {
    f.trucks = [];
    f.nextTruckAt = T0;
    const { farm } = run(f, [{ t: 'seen', s: 0 }]);
    f.truckSeq = farm.truckSeq;
    for (const t of farm.trucks) {
      const need = Math.max(...t.items.map((it) => Math.ceil(it.q / f.plots.filter((p) => p.candy === it.c).length) * CANDY[it.c].grow));
      assert.ok(need <= t.waitMax, `truck ${t.id} needs ${need}s, waits ${t.waitMax}s`);
    }
  }
});

test('catchUp (server /state) and applyAll (client) bring in the same trucks after a long absence', () => {
  const f = newFarm('agree', T0);
  const a = catchUp(f, at(7200)).farm.trucks;
  const b = run(f, [{ t: 'seen', s: 7200 }]).farm.trucks;
  assert.deepEqual(a, b);
});

// BUG (minor): the client merges 1 s ticks into one tick of up to 10 s stamped at the last second
// (client/farm/store.ts:126), but the server applies that merged tick at once. A truck that arrived
// mid-window loses the whole 10 s on the server and only part of it on the client, so patience and
// the speed tip differ (40/50 cases in the sim), and crops start melting a few seconds later on the
// server. Suggested fix: on the client, apply the merged tick the same way (re-run applyAll on the
// merged list), or never merge a tick across a truck arrival / ripening.
test.skip('ten 1 s ticks and one merged 10 s tick leave trucks with the same patience', () => {
  const f = newFarm('merge', T0);
  f.trucks = [];
  const start = f.nextTruckAt - 5000;
  const ones: Stamped[] = Array.from({ length: 10 }, (_, s) => ({ t: 'tick', dt: 1, at: start + (s + 1) * 1000 }));
  const merged: Stamped[] = [{ t: 'tick', dt: 10, at: start + 10_000 }];
  const a = applyAll(f, ones).farm.trucks;
  const b = applyAll(f, merged).farm.trucks;
  assert.deepEqual(a.map((t) => t.wait), b.map((t) => t.wait));
  assert.deepEqual(a.map(tipFor), b.map(tipFor));
});

// BUG (minor, robustness): the server only checks that an action has a string `t`
// (server/farm.ts:138). Missing or non-numeric fields turn into NaN inside step() and are saved.
test('a buySeeds action without n does not turn coins into NaN', () => {
  const f = newFarm('nan', T0);
  const r = applyAll(f, [{ t: 'buySeeds', c: 'lollipop', at: at(1) } as unknown as Stamped]);
  assert.ok(Number.isFinite(r.farm.coins));
});
test('a tick without dt does not send every truck away', () => {
  const f = newFarm('nan2', T0);
  const r = applyAll(f, [{ t: 'tick', at: at(1) } as unknown as Stamped]);
  assert.equal(r.farm.trucks.length, 1);
  assert.equal(r.farm.stats.missed, 0);
});
test('unlocking a name that is not a candy is refused', () => {
  const f = newFarm('nan3', T0);
  const r = applyAll(f, [{ t: 'unlock', c: 'toString', at: at(1) } as unknown as Stamped]);
  assert.ok(Number.isFinite(r.farm.coins));
  assert.equal(r.farm.unlocked.length, 2);
});

test('fertiliser: two crates, half the time; refused on a ripe or empty plot', () => {
  const f = newFarm('fert', T0);
  const r = run(f, [
    { t: 'fert', i: 0, s: 0 }, // empty
    { t: 'plant', i: 0, s: 0 },
    { t: 'fert', i: 0, s: 0 },
    { t: 'water', i: 0, s: 0 },
    { t: 'harvest', i: 0, s: 5 },
  ]);
  assert.equal(r.events.filter((e) => e.e === 'rejected').length, 1);
  // Both crates go straight to the pantry.
  assert.equal(r.farm.pantry.lollipop, 2);
  assert.equal(r.farm.fert, 0);
});

test('levels: monotonic xp table, every candy reachable', () => {
  for (let i = 1; i < LEVEL_XP.length; i++) assert.ok(LEVEL_XP[i]! > LEVEL_XP[i - 1]!);
  for (const c of CANDIES) assert.ok(levelFor(LEVEL_XP[c.level - 1]!) >= c.level, c.id);
});

test('daily rush: plan is deterministic and sane for a month of days', () => {
  let day = Date.parse('2026-12-01T00:00:00Z');
  for (let d = 0; d < 31; d++, day += 86400_000) {
    const id = new Date(day).toISOString().slice(0, 10);
    const p = rushPlan(id);
    assert.deepEqual(p, rushPlan(id));
    assert.equal(p.candies[0], 'lollipop');
    assert.equal(new Set(p.candies).size, 3);
    assert.ok(p.trucks.length >= 9, `${id}: only ${p.trucks.length} trucks`);
    assert.ok(p.stars[0] < p.stars[1] && p.stars[1] < p.stars[2] && p.stars[2] <= p.trucks.length);
    for (const t of p.trucks) {
      assert.ok(t.at >= 0 && t.at < p.length);
      for (const it of t.items) assert.ok(p.candies.includes(it.c));
      assert.ok(t.items.reduce((s, it) => s + it.q, 0) <= 5);
    }
    assert.equal(starsFor(p, p.trucks.length), 3);
    assert.equal(starsFor(p, 0), 0);
  }
});

test('daily rush: the same actions replayed give the same result (what /finish relies on)', () => {
  const day = '2026-12-09';
  const start = Date.parse(day + 'T12:00:00Z');
  const acts: Stamped[] = [];
  for (let s = 1; s <= 180; s++) {
    acts.push({ t: 'tick', dt: 1, at: start + s * 1000 });
    for (let i = 0; i < 6; i++) {
      acts.push({ t: 'harvest', i, at: start + s * 1000 });
      acts.push({ t: 'plant', i, at: start + s * 1000 });
      acts.push({ t: 'water', i, at: start + s * 1000 });
    }
    for (let id = 1; id <= 20; id++) acts.push({ t: 'deliver', id, at: start + s * 1000 });
  }
  const a = applyAll(newRushFarm(day, start), acts).farm;
  const b = applyAll(newRushFarm(day, start), acts).farm;
  assert.deepEqual(a, b);
  assert.ok(a.stats.delivered > 0);
  assert.ok(Number.isFinite(a.coins));
});

test('the Candy Co-op buys stored candy at half price, and only what is stored', () => {
  const f = newFarm('coop', T0);
  f.pantry = { lollipop: 3 };
  const before = f.coins;
  const r = run(f, [{ t: 'sellCoop', c: 'lollipop', n: 5, s: 1 }]);
  assert.equal(r.farm.pantry.lollipop, 0);
  assert.equal(r.farm.coins, before + 3 * Math.max(1, Math.floor(CANDY.lollipop.price / 2)));
  const again = run(r.farm, [{ t: 'sellCoop', c: 'lollipop', n: 1, s: 2 }]);
  assert.ok(again.events.some((e) => e.e === 'rejected'));
});

test('a Daily Rush run cannot store or sell to the Co-op (no score pumping)', () => {
  const f = newRushFarm('2026-12-07', T0);
  f.basket = [{ c: 'lollipop', f: 1 }];
  f.pantry = { lollipop: 3 };
  const coins = f.coins;
  const r = applyAll(f, [
    { t: 'store', at: T0 + 1000 },
    { t: 'sellCoop', c: 'lollipop', n: 3, at: T0 + 2000 },
  ]);
  assert.equal(r.events.filter((e) => e.e === 'rejected').length, 2);
  assert.equal(r.farm.coins, coins);
});
