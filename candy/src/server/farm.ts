// The farm's server routes. The server keeps the true copy of each player's farm and replays the
// actions the client sends through the same rules the client already ran.
import { Hono } from 'hono';
import { addDays, todayUTC } from '../shared/core';
import { CANDY, type CandyId } from '../shared/farm/candies';
import { dailyMult, type Sale } from '../shared/farm/market';
import { applyAll, catchUp, isFarm, level, newDay, newFarm, normalize, showcaseFarm, type Farm, type Stamped } from '../shared/farm/rules';
import { nameOf } from '../shared/farm/lab';
import { candyOfTheDay, payRoyalty } from './lab';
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
const collect = async (svc: Services, user: string, f: Farm, now: number): Promise<void> => {
  const coins = Number((await svc.kv.hGet(inboxKey(user), 'coins')) ?? 0);
  if (coins > 0) {
    await svc.kv.hIncrBy(inboxKey(user), 'coins', -coins);
    f.coins += coins;
  }
  // Royalties from the Lab (already counted in the coins above): a line of news for the bell.
  const roy = Number((await svc.kv.hGet(inboxKey(user), 'royalty')) ?? 0);
  if (roy > 0) {
    await svc.kv.hIncrBy(inboxKey(user), 'royalty', -roy);
    f.sales = [{ at: now, buyer: '#royalty', c: 'special' as const, q: roy, coins: roy }, ...f.sales].slice(0, SALES_KEEP);
    f.unread += 1;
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
  // The first visit of a day (a new farm's first visit included): today's prices, and the Lab's news.
  const fresh = !f || f.priceDay !== day;
  f ??= newFarm(user, now);
  if (fresh) {
    f.mult = await pricesFor(svc, day);
    f.priceDay = day;
  }
  const win = await candyOfTheDay(svc, day).catch(() => null);
  newDay(f, fresh, win ? { day, name: nameOf(win.recipe), by: win.by, house: win.house, recipe: win.recipe } : null, now);
  await collect(svc, user, f, now);
  await drainHelps(svc, user, f, now);
  return f;
};

/** Help from neighbours waits in its own key; only the owner's own load writes it into the farm. */
const helpQueue = (owner: string) => `helpq:${owner}`;
const drainHelps = async (svc: Services, user: string, f: Farm, now: number): Promise<void> => {
  const q = await svc.kv.hGetAll(helpQueue(user));
  const fields = Object.keys(q);
  if (!fields.length) return;
  await svc.kv.hDel(helpQueue(user), fields);
  const lastAt = f.lastAt;
  for (const field of fields.sort()) {
    const [at, i, ...rest] = field.split(':');
    const by = rest.join(':');
    const plot = f.plots[Number(i)];
    if (!plot || plot.stage !== 'dry') continue;
    const { farm: next, events } = applyAll(f, [{ t: 'water', i: Number(i), at: Math.min(now, Number(at) || now) }]);
    if (events.some((e) => e.e === 'rejected')) continue;
    Object.assign(f, next);
    f.helps = [...(f.helps ?? []), { by, at: Number(at) || now }].slice(-20);
  }
  // Watering for someone is not them playing: their clock (for "while you were away") stays put.
  f.lastAt = lastAt;
};

export const saveFarm = async (svc: Services, user: string, f: Farm): Promise<void> => {
  await svc.kv.set(key(user), JSON.stringify(f));
  // Recently active farmers, for the town list.
  await svc.kv.zAdd(TOWN, { member: user, score: f.lastAt });
};
const TOWN = 'town:farmers';
/** Someone's saved farm, or null when there is none or it cannot be read (never throws). */
const readFarm = async (svc: Services, user: string): Promise<Farm | null> => {
  try {
    const raw = await svc.kv.get(key(user));
    const x: unknown = raw ? JSON.parse(raw) : null;
    return isFarm(x) ? normalize(x) : null;
  } catch {
    return null;
  }
};
/** The town's weekly goal: vans filled by everyone, Monday to Sunday (UTC). */
export const WEEK_GOAL = 200;
const weekKey = (day: string): string => {
  const d = new Date(`${day}T00:00:00Z`);
  const monday = addDays(day, -((d.getUTCDay() + 6) % 7));
  return `town:week:${monday}`;
};
/** Adds vans to the town's weekly counter (also used by the test data). */
export const bumpWeek = async (svc: Services, day: string, n: number): Promise<void> => {
  await svc.kv.incrBy(weekKey(day), n);
};
export const townWeek = async (svc: Services, now: number): Promise<{ vans: number; goal: number }> => ({
  vans: Number((await svc.kv.get(weekKey(todayUTC(new Date(now))))) ?? 0),
  goal: WEEK_GOAL,
});
const HELPS_A_DAY = 5;
const HELP_COINS = 2;
/** Who you can visit: Granny Taffy's farm first, then the most recently active players. */
export type Neighbour = { name: string; level: number; plots: number; delivered: number; thirsty: number; house?: boolean };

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
    const win = await candyOfTheDay(svc, todayUTC(new Date(now))).catch(() => null);
    const cotd = win ? { name: nameOf(win.recipe), by: win.by, house: !!win.house } : null;
    if (!name) return c.json({ user: null, special: top, week, cotd });
    const raw = await svc.kv.get(key(name));
    if (!raw) return c.json({ user: name, fresh: true, special: top, week, cotd });
    const parsed: unknown = JSON.parse(raw);
    if (!isFarm(parsed)) return c.json({ user: name, fresh: true, special: top, week, cotd });
    const farm = catchUp(normalize(parsed), now).farm;
    const ripe = farm.plots.filter((p) => p.stage === 'growing' && p.readyAt !== undefined && p.readyAt <= now).length;
    const growing = farm.plots.filter((p) => p.stage === 'growing' && p.readyAt !== undefined && p.readyAt > now).length;
    return c.json({ user: name, fresh: false, coins: farm.coins, plots: farm.plots.length, trucks: farm.trucks.length, ripe, growing, special: top, week, cotd });
  });

  // Visiting other farms and watering their plots was taken out: farms are private, trade happens in the market.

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
    // The inventor of today's Candy of the Day earns royalties on every crate of it delivered.
    const royal = (next.stats.special ?? 0) - (farm.stats.special ?? 0);
    if (royal > 0) await payRoyalty(svc, day, royal);
    await saveFarm(svc, name, next);
    const out: FarmResponse = { user: name, now, farm: next, rejected: events.filter((e) => e.e === 'rejected').length };
    return c.json(out);
  });

  return r;
};
