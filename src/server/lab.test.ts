import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeLocalServices, makeMemoryKV, type LocalRequestCtx } from '../../tools/local/memory-services';
import { buildApp } from './app';
import type { LabOp, LabState } from '../shared/farm/api';
import type { Recipe } from '../shared/farm/lab';

const recipe = (n: number): Recipe => ({ mix: ['lollipop', 'gumdrop'], colors: ['#ff5c8a', n % 2 ? '#ffffff' : '#43c06d'], pattern: (['solid', 'stripes', 'dots', 'swirl'] as const)[n % 4]!, name: [n, n, n] });

const setup = () => {
  const ctx: LocalRequestCtx = { user: 'alice', postData: null, postId: null, now: new Date('2026-12-08T15:00:00Z') };
  const logs: string[] = [];
  const kv = makeMemoryKV();
  const app = buildApp(makeLocalServices(kv, () => ctx, (m) => logs.push(m)));
  const as = async <T>(user: string | null, method: 'GET' | 'POST', path: string, body?: unknown): Promise<T> => {
    ctx.user = user;
    const res = await app.request(`/api/lab${path}`, method === 'GET' ? {} : { method, body: JSON.stringify(body ?? {}), headers: { 'content-type': 'application/json' } });
    return (await res.json()) as T;
  };
  return { ctx, as, logs, app, kv };
};

test('enter a candy: once a day, valid recipes only, no exact copies', async () => {
  const { as } = setup();
  const s = await as<LabState>('alice', 'GET', '');
  assert.equal(s.entries.length, 3, "Granny's three are there from the start");
  assert.equal(s.closesAt, Date.parse('2026-12-09T00:00:00Z'));
  let r = await as<LabOp>('alice', 'POST', '/enter', { recipe: recipe(1) });
  assert.ok(r.ok, r.msg);
  assert.equal(r.entries.length, 4);
  assert.ok(r.mine);
  r = await as<LabOp>('alice', 'POST', '/enter', { recipe: recipe(2) });
  assert.equal(r.ok, false, 'a second entry the same day is refused');
  r = await as<LabOp>('bob', 'POST', '/enter', { recipe: { ...recipe(1), name: [5, 5, 5] } });
  assert.equal(r.ok, false, 'the same candy under another name is refused');
  r = await as<LabOp>('bob', 'POST', '/enter', { recipe: { ...recipe(2), mix: ['pizza'] } });
  assert.equal(r.ok, false);
  r = await as<LabOp>(null, 'POST', '/enter', { recipe: recipe(3) });
  assert.equal(r.ok, false, 'logged-out visitors can look but not enter');
});

test('votes: three a day, never your own, never twice for one candy', async () => {
  const { as } = setup();
  const mine = (await as<LabOp>('alice', 'POST', '/enter', { recipe: recipe(1) })).mine!;
  const bobs = (await as<LabOp>('bob', 'POST', '/enter', { recipe: recipe(2) })).mine!;
  assert.equal((await as<LabOp>('alice', 'POST', '/vote', { id: mine })).ok, false);
  assert.ok((await as<LabOp>('alice', 'POST', '/vote', { id: bobs })).ok);
  assert.equal((await as<LabOp>('alice', 'POST', '/vote', { id: bobs })).ok, false);
  assert.ok((await as<LabOp>('alice', 'POST', '/vote', { id: 'g0' })).ok);
  const third = await as<LabOp>('alice', 'POST', '/vote', { id: 'g1' });
  assert.ok(third.ok);
  assert.equal(third.votesLeft, 0);
  assert.equal((await as<LabOp>('alice', 'POST', '/vote', { id: 'g2' })).ok, false, 'no fourth vote');
  assert.equal((await as<LabOp>('alice', 'POST', '/vote', { id: 'nope' })).ok, false);
  assert.equal(third.entries.find((e) => e.id === bobs)?.votes, 1);
});

test('after 7 pm Eastern the contest closes: the winner is the next day’s Candy of the Day, and new entries go into the new contest', async () => {
  const { ctx, as, logs, app } = setup();
  const bobs = (await as<LabOp>('bob', 'POST', '/enter', { recipe: recipe(2) })).mine!;
  await as<LabOp>('alice', 'POST', '/vote', { id: bobs });
  await as<LabOp>('carol', 'POST', '/vote', { id: bobs });
  await as<LabOp>('dave', 'POST', '/vote', { id: 'g0' });
  // Before the close, today's Candy of the Day is yesterday's winner (Granny's: nobody else entered).
  assert.equal((await as<LabState>('alice', 'GET', '')).cotd?.house, true);
  // 7:00:30 pm Eastern.
  ctx.now = new Date('2026-12-09T00:00:30Z');
  // A vote for yesterday's entry no longer counts.
  assert.equal((await as<LabOp>('erin', 'POST', '/vote', { id: bobs })).ok, false);
  const s = await as<LabState>('alice', 'GET', '');
  assert.equal(s.day, '2026-12-09');
  assert.equal(s.cotd?.id, bobs);
  assert.equal(s.cotd?.by, 'bob');
  assert.equal(s.cotd?.votes, 2);
  assert.equal(s.cotd?.won, '2026-12-09');
  assert.equal(s.hall[0]?.id, bobs);
  assert.equal(s.hall[1]?.house, true, "yesterday's Granny winner is in the Hall too");
  assert.equal(s.entries.length, 3, 'a fresh contest with only Granny in it');
  assert.ok((await as<LabOp>('bob', 'POST', '/enter', { recipe: recipe(2) })).ok, 'bob can enter again in the new contest');
  // The daily job names the winner in the post and mentions the inventor in its comment.
  await app.request('/internal/scheduler/daily-post', { method: 'POST' });
  assert.ok(logs.some((l) => l.includes('[post]') && l.includes('Day 2: Sunny Cloud Bites by u/bob is today\'s Candy of the Day')), logs.join('\n'));
  assert.ok(logs.some((l) => l.includes('[app comment, pinned') && l.includes('u/bob')));
});

test('with no player entries Granny’s candy wins, and the post names her', async () => {
  const { ctx, as, logs, app } = setup();
  ctx.now = new Date('2026-12-09T00:10:00Z');
  const s = await as<LabState>('alice', 'GET', '');
  assert.equal(s.cotd?.house, true);
  await app.request('/internal/scheduler/daily-post', { method: 'POST' });
  assert.ok(logs.some((l) => l.includes('[post]') && l.includes('by Granny Taffy')));
});

test('royalties: the inventor earns a coin for every crate of their candy anyone delivers', async () => {
  const { ctx, as, app, kv } = setup();
  const bobs = (await as<LabOp>('bob', 'POST', '/enter', { recipe: recipe(2) })).mine!;
  await as<LabOp>('alice', 'POST', '/vote', { id: bobs });
  // The next day: bob's candy is the Candy of the Day on every farm, with three free seeds.
  ctx.now = new Date('2026-12-09T10:00:00Z');
  type F = { cotd?: { by: string }; seeds: Record<string, number>; pantry: Record<string, number>; trucks: { id: number; items: { c: string; q: number }[]; pay: number; wait: number; waitMax: number }[]; sales: { buyer: string; q: number; coins: number }[]; coins: number };
  const farmOf = async (user: string): Promise<F> => {
    ctx.user = user;
    return ((await (await app.request('/api/farm/state')).json()) as { farm: F }).farm;
  };
  const alice = await farmOf('alice');
  assert.equal(alice.cotd?.by, 'bob');
  assert.equal(alice.seeds.special, 3);
  // alice has two in her jar and a van that wants them (put there directly: growing them is the rules' business).
  const saved = JSON.parse((await kv.get('farm:alice'))!) as F;
  saved.pantry.special = 2;
  saved.trucks = [{ id: 900, items: [{ c: 'special', q: 2 }], pay: 10, wait: 500, waitMax: 500 }];
  await kv.set('farm:alice', JSON.stringify(saved));
  ctx.user = 'alice';
  const res = await app.request('/api/farm/act', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ actions: [{ t: 'deliver', id: 900, at: ctx.now.getTime() }] }) });
  const after = ((await res.json()) as { farm: F; rejected: number });
  assert.equal(after.rejected, 0);
  assert.equal(after.farm.pantry.special, 0);
  // bob finds the royalties waiting: two coins, and a line of news.
  const bobBefore = Number((await kv.hGet('inbox:bob', 'coins')) ?? 0);
  assert.equal(bobBefore, 2);
  const bob = await farmOf('bob');
  assert.equal(bob.sales[0]?.buyer, '#royalty');
  assert.equal(bob.sales[0]?.coins, 2);
});

test('test data: only on the test subreddit, once a day; fills the Lab, market, Rush board, bell, and makes today\'s candy yours', async () => {
  const { as, app, kv, ctx } = setup();
  ctx.user = 'owner';
  const r1 = (await (await app.request('/internal/menu/test-data', { method: 'POST' })).json()) as { showToast: string };
  assert.match(r1.showToast, /Test data loaded/);
  const r2 = (await (await app.request('/internal/menu/test-data', { method: 'POST' })).json()) as { showToast: string };
  assert.match(r2.showToast, /already loaded/);
  const lab = await as<LabState>('owner', 'GET', '');
  assert.equal(lab.entries.filter((e) => e.by.startsWith('test_')).length, 4);
  assert.equal(lab.cotd?.by, 'owner');
  assert.ok(lab.hall.length >= 3);
  ctx.user = 'owner';
  const farm = ((await (await app.request('/api/farm/state')).json()) as { farm: { seeds: Record<string, number>; sales: { buyer: string }[]; cotd?: { by: string } } }).farm;
  assert.ok((farm.seeds.special ?? 0) >= 5);
  assert.equal(farm.cotd?.by, 'owner');
  assert.ok(farm.sales.some((s) => s.buyer === 'test_maple'));
  assert.ok((await kv.zCard('mkt:gumdrop')) >= 1);
});

test('an upgrade replaces today\'s post only when its title is out of date, and deletes the old one', async () => {
  const { app, logs, kv } = setup();
  const install = () => app.request('/internal/triggers/on-app-install', { method: 'POST' });
  await install();
  const first = await kv.get(`post:2026-12-08`);
  assert.ok(first);
  // The same title again: nothing new.
  await install();
  assert.equal(await kv.get(`post:2026-12-08`), first);
  // An old post from before the title changed (no title kept for it): it is replaced and deleted.
  await kv.del(`posttitle:2026-12-08`);
  await install();
  const second = await kv.get(`post:2026-12-08`);
  assert.notEqual(second, first);
  assert.ok(logs.some((l) => l.includes(`[delete post] ${first}`)));
});
