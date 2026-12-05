import { Hono } from 'hono';
import type { Services } from '../services';

/** Routes for this game, mounted at /api/cafe. Reach the platform only through `svc`. */
export const cafeRoutes = (svc: Services) => {
  const r = new Hono();
  r.get('/ping', async (c) => c.json({ ok: true, game: 'cafe', user: (await svc.user()).name }));
  return r;
};
