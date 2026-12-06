// The farm's server routes. The server keeps the true copy of each player's farm and replays the
// actions the client sends through the same rules the client already ran.
import { Hono } from 'hono';
import { applyAll, catchUp, isFarm, newFarm, type Farm, type Stamped } from '../shared/farm/rules';
import type { ActRequest, FarmResponse } from '../shared/farm/api';
import type { Services } from './services';

const key = (user: string) => `farm:${user}`;
/** After this long without any action, anything left in the basket is put away for the player. */
const AWAY_MS = 90_000;
const MAX_ACTIONS = 300;

export const loadFarm = async (svc: Services, user: string, now: number): Promise<Farm> => {
  const raw = await svc.kv.get(key(user));
  if (raw) {
    try {
      const f: unknown = JSON.parse(raw);
      if (isFarm(f)) return f;
    } catch {
      /* fall through to a new farm */
    }
  }
  return newFarm(user, now);
};

export const saveFarm = (svc: Services, user: string, f: Farm): Promise<void> => svc.kv.set(key(user), JSON.stringify(f));

export const farmRoutes = (svc: Services) => {
  const r = new Hono();

  r.get('/state', async (c) => {
    const { name } = await svc.user();
    if (!name) return c.json({ offline: true }, 401);
    const now = svc.now().getTime();
    let farm = await loadFarm(svc, name, now);
    let away = false;
    if (farm.basket.length && now - farm.lastAt > AWAY_MS) {
      farm = applyAll(farm, [{ t: 'away', at: now }]).farm;
      away = true;
    }
    farm = catchUp(farm, now).farm;
    await saveFarm(svc, name, farm);
    const out: FarmResponse = { user: name, now, farm, away };
    return c.json(out);
  });

  r.post('/act', async (c) => {
    const { name } = await svc.user();
    if (!name) return c.json({ offline: true }, 401);
    const now = svc.now().getTime();
    const body = (await c.req.json().catch(() => null)) as ActRequest | null;
    const list = Array.isArray(body?.actions) ? body.actions.slice(0, MAX_ACTIONS) : [];
    const farm = await loadFarm(svc, name, now);
    // Trust the client's clock only within limits: never before the last action, never in the future.
    let floor = farm.lastAt;
    const actions: Stamped[] = [];
    for (const a of list) {
      if (!a || typeof a !== 'object' || typeof a.t !== 'string') continue;
      const at = Math.min(now + 1000, Math.max(floor, Number(a.at) || now));
      floor = at;
      actions.push({ ...a, at });
    }
    const { farm: next, events } = applyAll(farm, actions);
    await saveFarm(svc, name, next);
    const out: FarmResponse = { user: name, now, farm: next, rejected: events.filter((e) => e.e === 'rejected').length };
    return c.json(out);
  });

  return r;
};
