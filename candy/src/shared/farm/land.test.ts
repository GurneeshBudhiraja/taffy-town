import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nextLot } from './land';
import { applyAll, newFarm } from './rules';

const grow = (plots: { x: number; y: number }[], upto: number) => {
  const ps = plots.map((p) => ({ x: p.x, y: p.y }));
  while (ps.length < upto) ps.push(nextLot(ps)!);
  return ps;
};
const box = (ps: { x: number; y: number }[]) => ({
  w: Math.max(...ps.map((p) => p.x)) - Math.min(...ps.map((p) => p.x)) + 1,
  h: Math.max(...ps.map((p) => p.y)) - Math.min(...ps.map((p) => p.y)) + 1,
});

test('a farm grows in square rings around the plots it started with', () => {
  const start = newFarm('a', 0).plots;
  assert.deepEqual(box(grow(start, 16)), { w: 4, h: 4 });
  assert.deepEqual(box(grow(start, 36)), { w: 6, h: 6 });
  // Never wider than the next ring on the way there, and never a strip.
  for (let n = 5; n <= 36; n++) {
    const b = box(grow(start, n));
    assert.ok(Math.abs(b.w - b.h) <= 2, `${n} plots: ${b.w} by ${b.h}`);
    assert.ok(b.w <= (n <= 16 ? 4 : 6) && b.h <= (n <= 16 ? 4 : 6));
  }
});

test('the first four new plots go to four different sides', () => {
  const ps = grow(newFarm('a', 0).plots, 8).slice(4);
  const side = (p: { x: number; y: number }) => (p.x > 1 ? 'right' : p.x < 0 ? 'left' : p.y > 1 ? 'down' : 'up');
  assert.equal(new Set(ps.map(side)).size, 4);
});

test('the lot for sale can always be bought: it touches a plot', () => {
  let f = newFarm('a', 0);
  f.coins = 1e9;
  for (let n = 5; n <= 30; n++) {
    const lot = nextLot(f.plots)!;
    f = applyAll(f, [{ t: 'buyPlot', x: lot.x, y: lot.y, c: 'lollipop', at: 0 }]).farm;
    assert.equal(f.plots.length, n);
  }
});

test('an old strip-shaped farm fills in around its own middle', () => {
  const strip = [0, 1, 2, 3, 4, 5, 6, 7].flatMap((x) => [{ x, y: 0 }, { x, y: 1 }]);
  const b = box(grow(strip, 32));
  assert.equal(b.w, 8);
  assert.ok(b.h >= 4);
});
