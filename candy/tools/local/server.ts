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
// Local-only page that shows the looks side by side.
root.get('/looks.html', async (c) => {
  const { readFile } = await import('node:fs/promises');
  return c.html(await readFile(new URL('./looks.html', import.meta.url), 'utf8'));
});
root.all('/api/*', (c) => api.fetch(c.req.raw));
root.all('/internal/*', (c) => api.fetch(c.req.raw));
root.use('/*', serveStatic({ root: './dist/client' }));

const port = Number(process.argv[2] ?? 5210);
serve({ fetch: root.fetch, port });
console.log(`local candy farm on http://localhost:${port}/game.html?u=alice  (card: splash.html)`);
