import { Hono } from 'hono';
import type { Services } from '../services';

/** Routes for this game, mounted at /api/paint. Reach the platform only through `svc`. */
export const paintRoutes = (svc: Services) => {
  const r = new Hono();
  r.get('/ping', async (c) => c.json({ ok: true, game: 'paint', user: (await svc.user()).name }));
  return r;
};
