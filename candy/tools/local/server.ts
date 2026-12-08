// Local test server: serves the built client (dist/client) and the same API routes
// as Reddit, backed by in-memory storage.
//   npx tsx tools/local/server.ts [port]
// Open http://localhost:PORT/game.html?u=alice   (skew=3600 pretends an hour has passed)
//   u    = pretend username (omit for a logged-out visitor)
//   day  = pretend "today" and the post's day (default: real today, UTC)
//   post = pretend post id (default p1)
import { serve } from '@hono/node-server';
import { serveStatic } from '@hono/node-server/serve-static';
import { AsyncLocalStorage } from 'node:async_hooks';
import { networkInterfaces } from 'node:os';
import { Hono } from 'hono';
import { buildApp } from '../../src/server/app';
import { todayUTC, type PostData } from '../../src/shared/core';
import { makeLocalServices, makeMemoryKV, type LocalRequestCtx } from './memory-services';

const als = new AsyncLocalStorage<LocalRequestCtx>();
const kv = makeMemoryKV();
const svc = makeLocalServices(kv, () => als.getStore() ?? { user: null, postData: null, postId: null, now: new Date() }, (m) => console.log(m));
const api = buildApp(svc);

const root = new Hono();
root.use('*', async (c, next) => {
  // Identity and "post" come from the page URL (Referer) or the request itself.
  const ref = c.req.header('referer');
  const q = new URL(ref ?? c.req.url).searchParams;
  const own = new URL(c.req.url).searchParams;
  const get = (k: string) => own.get(`_${k}`) ?? q.get(k);
  const realToday = todayUTC();
  const day = get('day') ?? realToday;
  // The farm runs on real time. skew (seconds) shifts the server's clock to test coming back later.
  const now = new Date(Date.now() + Number(get('skew') ?? 0) * 1000);
  const postData: PostData = { game: 'candy', day };
  const ctx: LocalRequestCtx = { user: get('u'), postData, postId: `t3_${get('post') ?? 'p1'}`, now };
  return als.run(ctx, next);
});
// Local-only helper: lists posts created during this run, with links to open each one.
root.get('/local/posts', async (c) => {
  const posts = await kv.hGetAll('local:posts');
  const out = Object.entries(posts).map(([id, raw]) => {
    const p = JSON.parse(raw) as { title: string; day: string };
    const q = new URLSearchParams({ u: 'dave', day: p.day, post: id.replace('t3_', '') });
    return { id, title: p.title, url: `/game.html?${q}` };
  });
  return c.json(out);
});
// Local-only test data (refused through the public tunnel): candy and coins for ?u=, and two
// pretend neighbours' stalls, so the market can be tried without playing for an hour first.
root.get('/local/give', async (c) => {
  if (!/^(localhost|127\.0\.0\.1)(:|$)/.test(c.req.header('host') ?? '')) return c.text('local only', 403);
  const u = c.req.query('u') ?? 'alice';
  const raw = await kv.get(`farm:${u}`);
  if (!raw) return c.text('open the game as that user first', 404);
  const f = JSON.parse(raw) as { coins: number; pantry: Record<string, number>; unlocked: string[] };
  f.coins += 120;
  f.pantry.lollipop = (f.pantry.lollipop ?? 0) + 8;
  f.pantry.gumdrop = (f.pantry.gumdrop ?? 0) + 6;
  await kv.set(`farm:${u}`, JSON.stringify(f));
  const stalls: [string, string, number, number][] = [['bea', 'gumdrop', 4, 7], ['bea', 'lollipop', 3, 5], ['cam', 'cane', 5, 10], ['cam', 'lollipop', 2, 4], ['cam', 'gumdrop', 6, 6]];
  for (const [seller, candy, q, price] of stalls) {
    const id = String(await kv.incrBy('lstseq', 1));
    await kv.hSet(`lst:${id}`, { seller, c: candy, q: String(q), price: String(price) });
    await kv.zAdd(`mkt:${candy}`, { member: id, score: price + Number(id) / 1e9 });
    await kv.hSet(`stall:${seller}`, { [id]: '1' });
  }
  return c.text('ok');
});
// Local-only test data: two crates of the Candy of the Day in ?u='s jar and a van that wants them (royalties test).
root.get('/local/give-special', async (c) => {
  if (!/^(localhost|127\.0\.0\.1)(:|$)/.test(c.req.header('host') ?? '')) return c.text('local only', 403);
  const u = c.req.query('u') ?? 'alice';
  const raw = await kv.get(`farm:${u}`);
  if (!raw) return c.text('open the game as that user first', 404);
  const f = JSON.parse(raw) as { pantry: Record<string, number>; trucks: unknown[]; unlocked: string[] };
  if (!f.unlocked.includes('special')) return c.text('no Candy of the Day today', 409);
  f.pantry.special = (f.pantry.special ?? 0) + 2;
  f.trucks.push({ id: 9900, items: [{ c: 'special', q: 2 }], pay: 35, wait: 600, waitMax: 600 });
  await kv.set(`farm:${u}`, JSON.stringify(f));
  return c.text('ok');
});
root.get('/', (c) => c.redirect('/phone.html'));
// Local-only page: the game inside a phone-sized frame, as it opens in the Reddit app.
root.get('/phone.html', async (c) => {
  const { readFile } = await import('node:fs/promises');
  return c.html(await readFile(new URL('./phone.html', import.meta.url), 'utf8'));
});
// Changes whenever the client is rebuilt, so the phone page can reload itself.
root.get('/local/build', async (c) => {
  const { readdir, stat } = await import('node:fs/promises');
  const names = await readdir('./dist/client').catch(() => [] as string[]);
  const times = await Promise.all(names.map((n) => stat(`./dist/client/${n}`).then((s) => s.mtimeMs, () => 0)));
  return c.json({ at: Math.max(0, ...times), lan: lanAddress() });
});
root.all('/api/*', (c) => api.fetch(c.req.raw));
root.all('/internal/*', (c) => api.fetch(c.req.raw));
root.use('/*', serveStatic({ root: './dist/client' }));

const port = Number(process.argv.find((a) => /^\d+$/.test(a)) ?? 5210);
serve({ fetch: root.fetch, port, hostname: '0.0.0.0' });
console.log(`local candy farm on http://localhost:${port}/game.html?u=alice  (card: splash.html, phone view: phone.html)`);
const lan = lanAddress();
if (lan) console.log(`on a phone on the same Wi-Fi: http://${lan}:${port}/game.html?u=alice`);

// --watch rebuilds the client whenever a source file changes.
if (process.argv.includes('--watch')) {
  const { spawn } = await import('node:child_process');
  const child = spawn('npx', ['vite', 'build', '--watch'], { stdio: 'inherit' });
  process.on('exit', () => child.kill());
}

function lanAddress(): string | null {
  for (const list of Object.values(networkInterfaces()))
    for (const a of list ?? []) if (a.family === 'IPv4' && !a.internal) return a.address;
  return null;
}
