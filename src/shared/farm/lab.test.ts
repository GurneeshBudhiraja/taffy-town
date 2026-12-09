import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanRecipe, contestFor, contestNow, grannyEntries, nameOf, pickWinner, randomRecipe, sameCandy, type Invention, type Recipe } from './lab';

const R: Recipe = { mix: ['lollipop', 'gumdrop'], colors: ['#ff5c8a', '#ffffff'], pattern: 'stripes', name: [0, 0, 0] };

test('recipes: a good one is kept, bad ones are refused', () => {
  assert.deepEqual(cleanRecipe(R), R);
  assert.deepEqual(cleanRecipe({ ...R, colors: ['#FF5C8A', '#FFFFFF'] })?.colors, ['#ff5c8a', '#ffffff']);
  assert.equal(cleanRecipe({ ...R, mix: [] }), null);
  assert.equal(cleanRecipe({ ...R, mix: ['lollipop', 'gumdrop', 'cane', 'rock'] }), null);
  assert.equal(cleanRecipe({ ...R, mix: ['lollipop', 'pizza'] }), null);
  assert.equal(cleanRecipe({ ...R, colors: ['red', '#ffffff'] }), null);
  assert.equal(cleanRecipe({ ...R, pattern: 'plaid' }), null);
  assert.equal(cleanRecipe({ ...R, name: [0, 0, 99] }), null);
  assert.equal(cleanRecipe(null), null);
});

test('the same candy twice in the mix is allowed, and order makes a different candy', () => {
  assert.ok(cleanRecipe({ ...R, mix: ['lollipop', 'lollipop'] }));
  assert.equal(sameCandy(R, { ...R, mix: ['gumdrop', 'lollipop'] }), false);
  assert.equal(sameCandy(R, { ...R, name: [1, 2, 3] }), true);
});

test('names come from the word lists', () => {
  assert.equal(nameOf(R), 'Fizzy Moon Drops');
});

test('Granny enters three valid candies a day, the same for everyone, different each day', () => {
  const a = grannyEntries('2026-12-08');
  assert.equal(a.length, 3);
  for (const e of a) assert.deepEqual(cleanRecipe(e.recipe), e.recipe);
  assert.deepEqual(grannyEntries('2026-12-08'), a);
  assert.notDeepEqual(grannyEntries('2026-12-09').map((e) => e.recipe), a.map((e) => e.recipe));
});

test('a Mystery Mix uses only what was thrown in', () => {
  for (let k = 0; k < 50; k++) {
    const r = randomRecipe(`m${k}`, ['cane', 'rock', 'marsh', 'choco']);
    assert.ok(r.mix.length >= 2 && r.mix.length <= 3);
    assert.ok(r.mix.every((c) => ['cane', 'rock', 'marsh', 'choco'].includes(c)));
  }
});

test('winner: most votes, a player beats Granny on a tie, then the earlier entry', () => {
  const e = (id: string, votes: number, at: number, house = false): Invention => ({ id, by: house ? 'Granny Taffy' : id, house, day: 'd', recipe: R, votes, at });
  assert.equal(pickWinner([e('g0', 2, 0, true), e('a', 2, 50), e('b', 1, 10)])?.id, 'a');
  assert.equal(pickWinner([e('a', 2, 50), e('b', 2, 10)])?.id, 'b');
  assert.equal(pickWinner([e('g0', 0, 0, true), e('a', 3, 50)])?.id, 'a');
  assert.equal(pickWinner([]), null);
});

test('the contest closes at 00:00 UTC (7 pm Eastern); its winner is the next day’s candy', () => {
  const late = Date.parse('2026-12-08T23:59:59Z');
  assert.deepEqual(contestNow(late), { day: '2026-12-08', closesAt: Date.parse('2026-12-09T00:00:00Z') });
  // One second later (7:00:01 pm Eastern) a new contest is open.
  assert.equal(contestNow(late + 2000).day, '2026-12-09');
  assert.equal(contestFor('2026-12-09'), '2026-12-08');
});
