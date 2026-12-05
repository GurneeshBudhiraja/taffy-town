import { Hono } from 'hono';
import { addDays, dayNumber, todayUTC } from '../../shared/core';
import type { CommentBody, CommunityFlat, PublishBody, SignalMe, SignalResults, SignalState, SubmitBody, SubmitResponse } from '../../shared/signal/api';
import { decodeCustom, planFor } from '../../shared/signal/custom';
import { coverage, greedySetup, isValidPlacement, pctOfBest, scoreOf, solveBest, starTargets, starsFor, type Best, type Placement } from '../../shared/signal/signal';
import type { Services } from '../services';

const SCALE = 1_000_000;

/** Routes for Full Bars, mounted at /api/signal. */
export const signalRoutes = (svc: Services) => {
  const r = new Hono();
  const kv = svc.kv;

  /** Daily flats are keyed by day; player-made flats by their post. */
  const scopeOf = () => {
    const pd = svc.postData();
    const day = pd?.day ?? todayUTC(svc.now());
    const custom = pd?.custom ?? null;
    const scope = custom ? `p:${svc.postId()}` : `d:${day}`;
    return { day, custom, scope, plan: planFor(day, custom) };
  };

  const bestFor = async (scope: string, plan: ReturnType<typeof planFor>): Promise<Best & { house: number }> => {
    const key = `signal:${scope}:best`;
    const cached = await kv.get(key);
    if (cached) return JSON.parse(cached) as Best & { house: number };
    const best = { ...solveBest(plan), house: greedySetup(plan).score };
    await kv.set(key, JSON.stringify(best));
    return best;
  };

  const readMe = async (name: string | null): Promise<SignalMe> => {
    if (!name) return { name: null, streak: 0, bestStreak: 0, plays: 0, perfects: 0 };
    const h = await kv.hGetAll(`signal:u:${name}`);
    const today = todayUTC(svc.now());
    const last = h.last ?? '';
    // A streak is alive if the last daily was today or yesterday.
    const alive = last === today || last === addDays(today, -1);
    return { name, streak: alive ? Number(h.streak ?? 0) : 0, bestStreak: Number(h.best ?? 0), plays: Number(h.plays ?? 0), perfects: Number(h.perfects ?? 0) };
  };

  const resultsFor = async (scope: string, plan: ReturnType<typeof planFor>, placement: Placement, name: string | null): Promise<SignalResults> => {
    const best = await bestFor(scope, plan);
    const score = scoreOf(plan, coverage(plan, placement));
    const board = `signal:${scope}:scores`;
    const [players, below, perfects, heat, top, rank] = await Promise.all([
      kv.zCard(board),
      kv.zCount(board, 0, score * SCALE - 1),
      kv.zCount(board, best.score * SCALE, Number.MAX_SAFE_INTEGER),
      kv.hGetAll(`signal:${scope}:heat`),
      kv.zTop(board, 0, 4),
      name ? kv.zRevRank(board, name) : Promise.resolve(undefined),
    ]);
    const recorded = name ? (await kv.zScore(board, name)) !== undefined : false;
    const others = players - (recorded ? 1 : 0);
    return {
      score,
      best: best.score,
      house: best.house ?? 0,
      bestPlacement: best.placement,
      pct: pctOfBest(score, best.score),
      stars: starsFor(score, best.score),
      players,
      beat: others > 0 ? Math.round((below / others) * 100) : null,
      perfects,
      rank: rank === undefined ? null : rank + 1,
      heat: Object.fromEntries(Object.entries(heat).map(([k, v]) => [k, Number(v)])),
      top: top.map((t) => ({ name: t.member, score: Math.floor(t.score / SCALE) })),
    };
  };

  const communityFlats = async (): Promise<CommunityFlat[]> => {
    const rows = await kv.zTop('signal:flats', 0, 5);
    const here = svc.postId();
    return rows
      .map((row) => {
        try {
          return JSON.parse(row.member) as CommunityFlat;
        } catch {
          return null;
        }
      })
      .filter((f): f is CommunityFlat => !!f && f.postId !== here)
      .slice(0, 4);
  };

  const yesterdayStats = async (): Promise<{ players: number; perfects: number } | null> => {
    const y = addDays(todayUTC(svc.now()), -1);
    const board = `signal:d:${y}:scores`;
    const players = await kv.zCard(board);
    if (!players) return null;
    const cached = await kv.get(`signal:d:${y}:best`);
    if (!cached) return null;
    const best = JSON.parse(cached) as Best;
    return { players, perfects: await kv.zCount(board, best.score * SCALE, Number.MAX_SAFE_INTEGER) };
  };

  r.get('/state', async (c) => {
    const { day, custom, scope, plan } = scopeOf();
    const user = await svc.user();
    const me = await readMe(user.name);
    const saved = user.name ? await kv.hGet(`signal:${scope}:subs`, user.name) : undefined;
    const placement = saved ? (JSON.parse(saved) as Placement) : null;
    const author = custom ? ((await kv.get(`signal:${scope}:author`)) ?? decodeCustom(custom)?.author ?? null) : null;
    const state: SignalState = {
      day,
      dayNo: dayNumber(day),
      custom,
      author,
      isDaily: !custom,
      targets: starTargets((await bestFor(scope, plan)).score),
      me,
      placement,
      results: placement ? await resultsFor(scope, plan, placement, user.name) : null,
      community: await communityFlats(),
      yesterday: await yesterdayStats(),
      subreddit: svc.subreddit(),
    };
    return c.json(state);
  });

  r.post('/submit', async (c) => {
    const { day, custom, scope, plan } = scopeOf();
    const body = (await c.req.json().catch(() => null)) as SubmitBody | null;
    if (!body || !isValidPlacement(plan, body.placement)) {
      return c.json<SubmitResponse>({ ok: false, error: 'That setup is not valid for this flat.' }, 400);
    }
    const user = await svc.user();
    const name = user.name;
    if (!name) {
      // Logged-out visitors get their result but are not recorded.
      return c.json<SubmitResponse>({ ok: true, me: await readMe(null), results: await resultsFor(scope, plan, body.placement, null) });
    }
    const subs = `signal:${scope}:subs`;
    const already = await kv.hGet(subs, name);
    if (already) {
      const placement = JSON.parse(already) as Placement;
      return c.json<SubmitResponse>({ ok: true, me: await readMe(name), results: await resultsFor(scope, plan, placement, name) });
    }
    const best = await bestFor(scope, plan);
    const score = scoreOf(plan, coverage(plan, body.placement));
    const seq = await kv.incrBy(`signal:${scope}:seq`, 1);
    await kv.hSet(subs, { [name]: JSON.stringify(body.placement) });
    // Earlier players win ties: higher sort value for a lower sequence number.
    await kv.zAdd(`signal:${scope}:scores`, { member: name, score: score * SCALE + (SCALE - 1 - Math.min(seq, SCALE - 1)) });
    await Promise.all(body.placement.map((cell) => kv.hIncrBy(`signal:${scope}:heat`, String(cell), 1)));

    const ukey = `signal:u:${name}`;
    const u = await kv.hGetAll(ukey);
    const updates: Record<string, string> = { plays: String(Number(u.plays ?? 0) + 1) };
    if (score >= best.score) updates.perfects = String(Number(u.perfects ?? 0) + 1);
    const today = todayUTC(svc.now());
    if (!custom && day === today && u.last !== today) {
      const streak = u.last === addDays(today, -1) ? Number(u.streak ?? 0) + 1 : 1;
      updates.streak = String(streak);
      updates.last = today;
      updates.best = String(Math.max(streak, Number(u.best ?? 0)));
    }
    await kv.hSet(ukey, updates);
    if (score >= best.score && svc.setFlair) {
      // A small badge of honour for a perfect setup. Never block the result on it.
      svc.setFlair(name, `Full Bars \u00d7${updates.perfects}`).catch((e) => console.error('flair failed', e));
    }
    return c.json<SubmitResponse>({ ok: true, me: await readMe(name), results: await resultsFor(scope, plan, body.placement, name) });
  });

  // Only ever called from an explicit "Post comment" press by the player.
  r.post('/comment', async (c) => {
    const { day, custom, scope, plan } = scopeOf();
    const user = await svc.user();
    if (!user.name) return c.json({ ok: false, error: 'Log in to comment.' }, 401);
    const saved = await kv.hGet(`signal:${scope}:subs`, user.name);
    if (!saved) return c.json({ ok: false, error: 'Go live first.' }, 400);
    const body = ((await c.req.json().catch(() => null)) ?? {}) as CommentBody;
    const note = (body.note ?? '').toString().trim().slice(0, 280);
    const res = await resultsFor(scope, plan, JSON.parse(saved) as Placement, user.name);
    const stars = '★'.repeat(res.stars) + '☆'.repeat(3 - res.stars);
    const label = custom ? plan.name : `Full Bars #${dayNumber(day)}`;
    const line = `${label}: ${res.pct}% signal ${stars}`;
    try {
      await svc.commentAsUser(note ? `${note}\n\n${line}` : line, { scoreOnly: !note });
      return c.json({ ok: true });
    } catch (e) {
      console.error('signal comment failed', e);
      return c.json({ ok: false, error: 'Could not post the comment.' }, 500);
    }
  });

  // A player publishes a flat they drew as its own post.
  r.post('/publish', async (c) => {
    const user = await svc.user();
    if (!user.name) return c.json({ ok: false, error: 'Log in to post your flat.' }, 401);
    const body = (await c.req.json().catch(() => null)) as PublishBody | null;
    const decoded = body ? decodeCustom(body.custom) : null;
    if (!body || !decoded) return c.json({ ok: false, error: 'That flat is not valid yet.' }, 400);
    const today = todayUTC(svc.now());
    const made = await kv.hIncrBy(`signal:made:${today}`, user.name, 1);
    if (made > 3) return c.json({ ok: false, error: 'Three flats a day is the limit. Come back tomorrow.' }, 429);
    try {
      const id = await svc.createPost({ game: 'signal', title: `${decoded.plan.name} — a flat by u/${user.name}`, day: today, custom: body.custom });
      await kv.set(`signal:p:${id}:author`, user.name);
      await kv.zAdd('signal:flats', { member: JSON.stringify({ postId: id, name: decoded.plan.name, author: user.name }), score: svc.now().getTime() });
      return c.json({ ok: true, postId: id });
    } catch (e) {
      console.error('signal publish failed', e);
      return c.json({ ok: false, error: 'Could not create the post.' }, 500);
    }
  });

  return r;
};
