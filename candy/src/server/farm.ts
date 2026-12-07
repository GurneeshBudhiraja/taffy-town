// The farm's server routes. The server keeps the true copy of each player's farm and replays the
// actions the client sends through the same rules the client already ran.
import { Hono } from 'hono';
import { addDays, todayUTC } from '../shared/core';
import type { CandyId } from '../shared/farm/candies';
import { dailyMult, type Sale } from '../shared/farm/market';
import { applyAll, catchUp, isFarm, level, newFarm, normalize, showcaseFarm, type Farm, type Stamped } from '../shared/farm/rules';
import type { ActRequest, FarmResponse } from '../shared/farm/api';
import type { Services } from './services';

const key = (user: string) => `farm:${user}`;
/** After this long without any action, anything left in the basket is put away for the player. */
const AWAY_MS = 90_000;
/** Away at least this long and the game opens with a short "while you were away" card. */
const BACK_MS = 5 * 60_000;
const MAX_ACTIONS = 300;
const SALES_KEEP = 30;

export const soldKey = (day: string) => `sold:${day}`;
export const inboxKey = (user: string) => `inbox:${user}`;
export const salesKey = (user: string) => `sales:${user}`;

/** Today's price multipliers, worked out once a day from what the town delivered yesterday. */
export const pricesFor = async (svc: Services, day: string): Promise<Partial<Record<CandyId, number>>> => {
  const cached = await svc.kv.get(`prices:${day}`);
  if (cached) return JSON.parse(cached) as Partial<Record<CandyId, number>>;
  const raw = await svc.kv.hGetAll(soldKey(addDays(day, -1)));
  const sold = Object.fromEntries(Object.entries(raw).map(([c, n]) => [c, Number(n)])) as Partial<Record<CandyId, number>>;
  const mult = dailyMult(day, sold);
  await svc.kv.set(`prices:${day}`, JSON.stringify(mult));
  return mult;
};

/** Moves coins and sales news that buyers left for this player into their farm. */
const collect = async (svc: Services, user: string, f: Farm): Promise<void> => {
  const coins = Number((await svc.kv.hGet(inboxKey(user), 'coins')) ?? 0);
  if (coins > 0) {
    await svc.kv.hIncrBy(inboxKey(user), 'coins', -coins);
    f.coins += coins;
  }
  const news = await svc.kv.hGetAll(salesKey(user));
  const fields = Object.keys(news);
  if (fields.length) {
    await svc.kv.hDel(salesKey(user), fields);
    const sales = fields.map((k) => JSON.parse(news[k]!) as Sale).sort((a, b) => b.at - a.at);
    f.sales = [...sales, ...f.sales].slice(0, SALES_KEEP);
    f.unread += sales.length;
  }
};

/** Loads a player's farm and brings it up to date: today's prices, money from sales, arrived trucks. */
export const prepareFarm = async (svc: Services, user: string, now: number): Promise<Farm> => {
  let f: Farm | null = null;
  const raw = await svc.kv.get(key(user));
  if (raw) {
    try {
      const x: unknown = JSON.parse(raw);
      if (isFarm(x)) f = normalize(x);
    } catch {
      f = null;
    }
  }
  const day = todayUTC(new Date(now));
  if (!f) {
    f = newFarm(user, now);
    f.mult = await pricesFor(svc, day);
    f.priceDay = day;
  }
  if (f.priceDay !== day) {
    f.mult = await pricesFor(svc, day);
    f.priceDay = day;
  }
  await collect(svc, user, f);
  return f;
};

export const saveFarm = async (svc: Services, user: string, f: Farm): Promise<void> => {
  await svc.kv.set(key(user), JSON.stringify(f));
  // Recently active farmers, for the town list.
  await svc.kv.zAdd(TOWN, { member: user, score: f.lastAt });
};
const TOWN = 'town:farmers';
/** The town's weekly goal: vans filled by everyone, Monday to Sunday (UTC). */
export const WEEK_GOAL = 200;
const weekKey = (day: string): string => {
  const d = new Date(`${day}T00:00:00Z`);
  const monday = addDays(day, -((d.getUTCDay() + 6) % 7));
  return `town:week:${monday}`;
};
export const townWeek = async (svc: Services, now: number): Promise<{ vans: number; goal: number }> => ({
  vans: Number((await svc.kv.get(weekKey(todayUTC(new Date(now))))) ?? 0),
  goal: WEEK_GOAL,
});
const HELPS_A_DAY = 5;
const HELP_COINS = 2;
/** Who you can visit: Granny Taffy's farm first, then the most recently active players. */
export type Neighbour = { name: string; level: number; plots: number; delivered: number; house?: boolean };

export const farmRoutes = (svc: Services) => {
  const r = new Hono();

  r.get('/state', async (c) => {
    const { name } = await svc.user();
    if (!name) return c.json({ offline: true }, 401);
    const now = svc.now().getTime();
    let farm = await prepareFarm(svc, name, now);
    const since = farm.lastAt;
    let away = false;
    if (farm.basket.length && now - farm.lastAt > AWAY_MS) {
      farm = applyAll(farm, [{ t: 'away', at: now }]).farm;
      away = true;
    }
    const caught = catchUp(farm, now);
    farm = caught.farm;
    await saveFarm(svc, name, farm);
    const out: FarmResponse = { user: name, now, farm, away };
    if (now - since > BACK_MS && farm.stats.harvested + farm.stats.delivered > 0) {
      const sales = farm.sales.filter((x) => x.at > since);
      out.back = {
        mins: Math.round((now - since) / 60_000),
        trucksIn: caught.events.filter((e) => e.e === 'truckIn').length,
        trucksLeft: caught.events.filter((e) => e.e === 'truckLeft').length,
        ripe: farm.plots.filter((p) => p.stage === 'growing' && p.readyAt !== undefined && p.readyAt <= now).length,
        helpers: [...new Set((farm.helps ?? []).filter((h) => h.at > since).map((h) => h.by))].slice(0, 3),
        helped: (farm.helps ?? []).filter((h) => h.at > since).length,
        sold: sales.reduce((n, x) => n + x.q, 0),
        earned: sales.reduce((n, x) => n + x.coins, 0),
        stored: away,
      };
    }
    return c.json(out);
  });

  // A short summary for the feed card: read only, so scrolling past the post changes nothing.
  r.get('/card', async (c) => {
    const { name } = await svc.user();
    const now = svc.now().getTime();
    // Today's best price among the candies a beginner can grow or soon unlock: the day's headline.
    const mult = await pricesFor(svc, todayUTC(new Date(now)));
    const special = (['lollipop', 'gumdrop', 'cane', 'jellybean'] as const)
      .map((id) => ({ c: id, pct: Math.round(((mult[id] ?? 1) - 1) * 100) }))
      .sort((a, b) => b.pct - a.pct)[0];
    const top = special && special.pct > 0 ? special : null;
    const week = await townWeek(svc, now);
    if (!name) return c.json({ user: null, special: top, week });
    const raw = await svc.kv.get(key(name));
    if (!raw) return c.json({ user: name, fresh: true, special: top, week });
    const parsed: unknown = JSON.parse(raw);
    if (!isFarm(parsed)) return c.json({ user: name, fresh: true, special: top, week });
    const farm = catchUp(normalize(parsed), now).farm;
    const ripe = farm.plots.filter((p) => p.stage === 'growing' && p.readyAt !== undefined && p.readyAt <= now).length;
    const growing = farm.plots.filter((p) => p.stage === 'growing' && p.readyAt !== undefined && p.readyAt > now).length;
    return c.json({ user: name, fresh: false, coins: farm.coins, plots: farm.plots.length, trucks: farm.trucks.length, ripe, growing, special: top, week });
  });

  r.get('/town', async (c) => {
    const { name } = await svc.user();
    const now = svc.now().getTime();
    const granny = showcaseFarm(now);
    const out: Neighbour[] = [{ name: 'Granny Taffy', level: level(granny), plots: granny.plots.length, delivered: granny.stats.delivered, house: true }];
    for (const m of await svc.kv.zTop(TOWN, 0, 24)) {
      if (m.member === name || out.length >= 13) continue;
      const raw = await svc.kv.get(key(m.member));
      const f: unknown = raw ? JSON.parse(raw) : null;
      if (!isFarm(f)) continue;
      out.push({ name: m.member, level: level(f), plots: f.plots.length, delivered: f.stats.delivered });
    }
    return c.json({ farmers: out, week: await townWeek(svc, now) });
  });

  r.get('/visit', async (c) => {
    const who = (c.req.query('name') ?? '').slice(0, 40);
    const now = svc.now().getTime();
    if (who === 'Granny Taffy') return c.json({ name: who, farm: showcaseFarm(now), house: true });
    const raw = who ? await svc.kv.get(key(who)) : undefined;
    const f: unknown = raw ? JSON.parse(raw) : null;
    if (!isFarm(f)) return c.json({ error: 'not found' }, 404);
    // Only what can be seen from the road: land and crops, not coins or stores.
    const seen = catchUp(normalize(f), now).farm;
    return c.json({ name: who, farm: { ...seen, coins: 0, pantry: {}, basket: [], seeds: {}, sales: [], trucks: [] } });
  });

  // Lend a hand: water one dry plot on a neighbour's farm. Five times a day; 2 coins each.
  r.post('/help', async (c) => {
    const { name } = await svc.user();
    if (!name) return c.json({ ok: false, msg: 'Log in to help' }, 401);
    const body = (await c.req.json().catch(() => ({}))) as { name?: unknown; i?: unknown };
    const who = typeof body.name === 'string' ? body.name.slice(0, 40) : '';
    const i = typeof body.i === 'number' && Number.isInteger(body.i) ? body.i : -1;
    if (!who || who === name) return c.json({ ok: false, msg: 'Pick a neighbour' });
    const now = svc.now().getTime();
    const used = await svc.kv.incrBy(`help:${todayUTC(new Date(now))}:${name}`, 1);
    if (used > HELPS_A_DAY) return c.json({ ok: false, msg: `You have helped ${HELPS_A_DAY} times today. Thank you!` });
    if (who === 'Granny Taffy') {
      await svc.kv.hIncrBy(inboxKey(name), 'coins', HELP_COINS);
      return c.json({ ok: true, msg: 'Granny thanks you, dear!' });
    }
    const raw = await svc.kv.get(key(who));
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    if (!isFarm(parsed)) return c.json({ ok: false, msg: 'That farm is gone' });
    const f = normalize(parsed);
    if (f.plots[i]?.stage !== 'dry') return c.json({ ok: false, msg: 'Someone already watered it' });
    const { farm: next, events } = applyAll(f, [{ t: 'water', i, at: now }]);
    if (events.some((e) => e.e === 'rejected')) return c.json({ ok: false, msg: 'That plot cannot be watered' });
    // The owner's own clock (lastAt) is left alone, so their "while you were away" stays right.
    next.lastAt = f.lastAt;
    next.helps = [...(f.helps ?? []), { by: name, at: now }].slice(-20);
    await svc.kv.set(key(who), JSON.stringify(next));
    await svc.kv.hIncrBy(inboxKey(name), 'coins', HELP_COINS);
    return c.json({ ok: true, msg: `You watered u/${who}'s ${next.plots[i]!.candy === 'cotton' ? 'cotton candy' : 'plot'}. +${HELP_COINS} coins` });
  });

  r.post('/act', async (c) => {
    const { name } = await svc.user();
    if (!name) return c.json({ offline: true }, 401);
    const now = svc.now().getTime();
    const body = (await c.req.json().catch(() => null)) as ActRequest | null;
    const list = Array.isArray(body?.actions) ? body.actions.slice(0, MAX_ACTIONS) : [];
    const farm = await prepareFarm(svc, name, now);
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
    // Count what the town delivered today; tomorrow's prices lean on it.
    const day = todayUTC(new Date(now));
    for (const e of events) {
      if (e.e !== 'delivered') continue;
      const t = farm.trucks.find((x) => x.id === e.id) ?? catchUp(farm, now).farm.trucks.find((x) => x.id === e.id);
      for (const it of t?.items ?? []) await svc.kv.hIncrBy(soldKey(day), it.c, it.q);
      await svc.kv.incrBy(weekKey(day), 1);
    }
    await saveFarm(svc, name, next);
    const out: FarmResponse = { user: name, now, farm: next, rejected: events.filter((e) => e.e === 'rejected').length };
    return c.json(out);
  });

  return r;
};
