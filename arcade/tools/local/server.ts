// Local test server: serves the built client (dist/client) and the same API routes
// as Reddit, backed by in-memory storage.
//   npx tsx tools/local/server.ts [port]
// Open http://localhost:PORT/<game>.html?u=alice&day=2026-12-05
//   u    = pretend username (omit for a logged-out visitor)
//   day  = pretend "today" and the post's day (default: real today, UTC)
//   post = pretend post id (default p1)
import { serve } from '@hono/node-server';
import { serveStatic } from '@hono/node-server/serve-static';
import { AsyncLocalStorage } from 'node:async_hooks';
import { Hono } from 'hono';
import { buildApp } from '../../src/server/app';
import { todayUTC, type GameId, type PostData } from '../../src/shared/core';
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
  const page = new URL(ref ?? c.req.url).pathname.replace(/^\//, '').replace(/\.html$/, '');
  const game = (get('game') ?? page) as GameId;
  const realToday = todayUTC();
  const day = get('day') ?? realToday;
  const now = get('today') ? new Date(get('today') + 'T12:00:00Z') : get('day') ? new Date(day + 'T12:00:00Z') : new Date();
  const custom = get('custom') ?? undefined;
  const postData: PostData | null = ['signal', 'cafe', 'clue', 'paint', 'lunch'].includes(game) ? { game, day, ...(custom ? { custom } : {}) } : null;
  const ctx: LocalRequestCtx = { user: get('u'), postData, postId: `t3_${get('post') ?? 'p1'}`, now };
  return als.run(ctx, next);
});
// Local-only helper: lists posts created during this run, with links to open each one.
root.get('/local/posts', async (c) => {
  const posts = await kv.hGetAll('local:posts');
  const out = Object.entries(posts).map(([id, raw]) => {
    const p = JSON.parse(raw) as { game: string; title: string; day: string; custom?: string };
    const q = new URLSearchParams({ u: 'dave', day: p.day, post: id.replace('t3_', ''), ...(p.custom ? { custom: p.custom } : {}) });
    return { id, title: p.title, url: `/${p.game}.html?${q}` };
  });
  return c.json(out);
});
// Local-only helper: saves a picture rendered in the browser (the feed card's 3D stills) into
// public/lunch/cards/. Only plain file names, only PNG or WebP.
root.post('/local/save-card', async (c) => {
  const name = c.req.query('name') ?? '';
  if (!/^[a-z0-9-]+\.(png|webp)$/.test(name)) return c.json({ error: 'bad name' }, 400);
  const { mkdir, writeFile } = await import('node:fs/promises');
  await mkdir('public/lunch/cards', { recursive: true });
  await writeFile(`public/lunch/cards/${name}`, Buffer.from(await c.req.arrayBuffer()));
  return c.json({ saved: name });
});
root.all('/api/*', (c) => api.fetch(c.req.raw));
root.all('/internal/*', (c) => api.fetch(c.req.raw));
root.use('/*', serveStatic({ root: './dist/client' }));

const port = Number(process.argv[2] ?? 5199);
serve({ fetch: root.fetch, port });
console.log(`local arcade on http://localhost:${port}/  (signal.html, cafe.html, clue.html, paint.html, splash.html)`);
