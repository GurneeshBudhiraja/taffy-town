// Daily Rush scoring. The client plays the rush on its own and sends its actions; the server
// replays them on the day's farm with the same rules, so the score is the server's.
import { Hono } from 'hono';
import { GAME_TITLE, addDays, dayNumber, todayUTC } from '../shared/core';
import { applyAll, newRushFarm, type Stamped } from '../shared/farm/rules';
import { rushPlanFor, rushReward, starsFor, type RushResult, type RushToday } from '../shared/farm/rush';
import { prepareFarm, saveFarm } from './farm';
import type { Services } from './services';

const resultKey = (day: string, user: string) => `rush:${day}:${user}`;
const boardKey = (day: string) => `rushboard:${day}`;
const townKey = (day: string) => `rushtown:${day}`;
const streakKey = (user: string) => `rushstreak:${user}`;

const today = async (svc: Services, user: string | null, day: string): Promise<RushToday> => {
  const raw = user ? await svc.kv.get(resultKey(day, user)) : undefined;
  const result = raw ? (JSON.parse(raw) as RushResult) : null;
  const st = user ? await svc.kv.hGetAll(streakKey(user)) : {};
  const town = await svc.kv.hGetAll(townKey(day));
  const top = (await svc.kv.zTop(boardKey(day), 0, 4)).map((m) => {
    const [name, trucks] = m.member.split('|');
    return { user: name ?? '', trucks: Number(trucks ?? 0), coins: Math.floor(m.score) };
  });
  let rank: number | null = null;
  if (result && user) {
    const r = await svc.kv.zRevRank(boardKey(day), `${user}|${result.trucks}`);
    rank = r === undefined ? null : r + 1;
  }
  // A streak only counts if the last rush was today or yesterday.
  const last = st.last ?? '';
  const cur = last === day || last === addDays(day, -1) ? Number(st.cur ?? 0) : 0;
  return { day, result, streak: { cur, best: Number(st.best ?? 0) }, town: { players: Number(town.players ?? 0), trucks: Number(town.trucks ?? 0) }, top, rank };
};

export const rushRoutes = (svc: Services) => {
  const r = new Hono();

  r.get('/today', async (c) => {
    const { name } = await svc.user();
    const day = todayUTC(svc.now());
    return c.json(await today(svc, name, day));
  });

  r.post('/finish', async (c) => {
    const { name } = await svc.user();
    if (!name) return c.json({ offline: true }, 401);
    const now = svc.now().getTime();
    const day = todayUTC(svc.now());
    if (await svc.kv.get(resultKey(day, name))) return c.json(await today(svc, name, day));
    const body = (await c.req.json().catch(() => ({}))) as { start?: number; actions?: Stamped[] };
    // The Rush is played on the player's own land: built here from their saved farm, as the client built it.
    // Loaded once and saved straight away, so coins collected from the inbox on the way are kept.
    const home = await prepareFarm(svc, name, now);
    await saveFarm(svc, name, home);
    const own = home.plots.map((p) => ({ x: p.x, y: p.y, candy: p.candy }));
    const plan = rushPlanFor(day, own);
    const start = Number(body.start);
    const end = start + plan.length * 1000;
    // The rush must have really run its three minutes, and recently.
    if (!(start > now - 20 * 60_000 && end <= now + 3000)) return c.json({ error: 'timing' }, 400);
    const acts = (Array.isArray(body.actions) ? body.actions.slice(0, 3000) : [])
      .filter((a) => a && typeof a.t === 'string')
      .map((a) => ({ ...a, at: Math.min(end, Math.max(start, Number(a.at) || start)) }))
      .sort((a, b) => a.at - b.at);
    const { farm } = applyAll(newRushFarm(day, start, own), acts);
    const stars = starsFor(plan, farm.stats.delivered);
    const result: RushResult = { day, trucks: farm.stats.delivered, total: plan.trucks.length, coins: farm.coins, stars, reward: rushReward(farm.coins, stars), at: now };
    await svc.kv.set(resultKey(day, name), JSON.stringify(result));
    await svc.kv.zAdd(boardKey(day), { member: `${name}|${result.trucks}`, score: result.coins + result.trucks / 1000 });
    await svc.kv.hIncrBy(townKey(day), 'players', 1);
    await svc.kv.hIncrBy(townKey(day), 'trucks', result.trucks);
    const st = await svc.kv.hGetAll(streakKey(name));
    const cur = st.last === addDays(day, -1) ? Number(st.cur ?? 0) + 1 : 1;
    await svc.kv.hSet(streakKey(name), { last: day, cur: String(cur), best: String(Math.max(cur, Number(st.best ?? 0))) });
    // The rush pays into your own farm.
    home.coins += result.reward;
    await saveFarm(svc, name, home);
    return c.json(await today(svc, name, day));
  });

  r.post('/share', async (c) => {
    const { name } = await svc.user();
    if (!name) return c.json({ ok: false }, 401);
    const day = todayUTC(svc.now());
    const raw = await svc.kv.get(resultKey(day, name));
    if (!raw) return c.json({ ok: false });
    const res = JSON.parse(raw) as RushResult;
    const stars = '★'.repeat(res.stars) + '☆'.repeat(3 - res.stars);
    const t = await today(svc, name, day);
    const place = t.rank && t.town.players ? ` · #${t.rank} of ${t.town.players}` : '';
    const ok = await svc.commentAsUser(`${GAME_TITLE} Daily Rush, day ${dayNumber(day)}: ${stars} · ${res.trucks} of ${res.total} vans filled${place}`, { scoreOnly: true });
    return c.json({ ok });
  });

  return r;
};
