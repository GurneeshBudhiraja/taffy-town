// Paint Line server. Reaches the platform only through `svc`.
// Storage keys (all prefixed paint:):
//   paint:daily:{day}            -> drawing id featured that day (fixed once chosen)
//   paint:drawing:{id}           hash  cells,title,artist,at        (community drawings)
//   paint:fresh / paint:top      zsets of drawing ids by time / by likes
//   paint:by:{user}              zset of that user's drawing ids
//   paint:meta:{id}              hash  likes, featured
//   paint:like:{id}, paint:rep:{id}  hash user -> '1' | '0'
//   paint:hidden                 hash id -> '1'   (reported enough times)
//   paint:lvl:{ver}:{key}        cached generated level (key = id~difficulty)
//   paint:res:{key}              hash user -> result JSON
//   paint:sc:{key}               zset user -> sends
//   paint:stat:{key}             hash solves,sends,s1,s2,s3
//   paint:user:{user}            hash streak,best,lastDay,solved,drawn,d:{day},p:{day}
//   paint:cm:{key}               hash user -> '1' (commented)
import { Hono } from 'hono';
import { addDays, dayNumber, hashString, todayUTC } from '../../shared/core';
import type { CommunityResp, DrawingResp, LikeResp, Me, Puzzle, PuzzleKind, Result, SimpleResp, SolveResp, StateResp, Stats, Tile } from '../../shared/paint/api';
import { DIFF_NAMES, dailyDiff, dailyHouseFor } from '../../shared/paint/daily';
import { LEVEL_VERSION, generateLevel } from '../../shared/paint/generator';
import { DAILY_HOUSE, HOUSE, houseById } from '../../shared/paint/house';
import { checkDrawing, checkTitle } from '../../shared/paint/quality';
import { applyMove, cartCount, decodeCells, encodeCells, initSim, starsFor, type Cart, type Level } from '../../shared/paint/sim';
import { colorName, commentText } from '../../shared/paint/text';
import { titleFor } from '../posts';
import type { Services } from '../services';

const REPORTS_TO_HIDE = 3;
const DRAWINGS_PER_DAY = 3;
const POSTS_PER_DAY = 1;
const COMMUNITY_DIFF = 2;

// A nicer daily post title than the default "Paint Line #5".
titleFor.paint = (day) => `Paint Line #${dayNumber(day)}: finish today’s drawing (${DIFF_NAMES[dailyDiff(day)] ?? 'Medium'})`;

type Drawing = { id: string; cells: string; title: string; artist: string | null };

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const num = (v: string | undefined): number => (v === undefined ? 0 : Number(v) || 0);
const str = (v: unknown): string => (typeof v === 'string' ? v : '');
const int = (v: unknown, lo: number, hi: number): number => {
  const n = typeof v === 'number' && Number.isFinite(v) ? Math.round(v) : lo;
  return Math.max(lo, Math.min(hi, n));
};

const isCart = (v: unknown): v is Cart =>
  isRecord(v) && typeof v.id === 'number' && typeof v.color === 'number' && typeof v.shots === 'number';
const isLevel = (v: unknown): v is Level =>
  isRecord(v) &&
  typeof v.bay === 'number' &&
  typeof v.par === 'number' &&
  typeof v.diff === 'number' &&
  Array.isArray(v.lanes) &&
  v.lanes.every((l) => Array.isArray(l) && l.every(isCart));
const isResult = (v: unknown): v is Result =>
  isRecord(v) && typeof v.sends === 'number' && typeof v.par === 'number' && typeof v.stars === 'number' &&
  typeof v.undos === 'number' && typeof v.ms === 'number' && typeof v.opening === 'string';

const parseJson = (s: string | undefined): unknown => {
  if (!s) return null;
  try {
    const v: unknown = JSON.parse(s);
    return v;
  } catch {
    return null;
  }
};

export const paintRoutes = (svc: Services) => {
  const r = new Hono();
  const kv = svc.kv;

  const body = async (c: { req: { json: () => Promise<unknown> } }): Promise<Record<string, unknown>> => {
    try {
      const b = await c.req.json();
      return isRecord(b) ? b : {};
    } catch {
      return {};
    }
  };

  const getDrawing = async (id: string): Promise<Drawing | null> => {
    const h = houseById(id);
    if (h) return { id: h.id, cells: h.cells, title: h.title, artist: null };
    if (!/^u-[a-z0-9]{1,14}$/.test(id)) return null;
    const d = await kv.hGetAll(`paint:drawing:${id}`);
    if (!d.cells || !decodeCells(d.cells)) return null;
    return { id, cells: d.cells, title: d.title ?? 'Untitled', artist: d.artist ?? null };
  };

  const isHidden = async (id: string): Promise<boolean> => (await kv.hGet('paint:hidden', id)) === '1';

  const levelFor = async (d: Drawing, diff: number): Promise<Level> => {
    const k = `paint:lvl:${LEVEL_VERSION}:${d.id}~${diff}`;
    const cached = parseJson(await kv.get(k));
    if (isLevel(cached)) return cached;
    const cells = decodeCells(d.cells) ?? [];
    const level = generateLevel(cells, diff);
    await kv.set(k, JSON.stringify(level));
    return level;
  };

  /** The drawing featured on a day. Chosen once, then fixed, so old posts never change. */
  const resolveDaily = async (day: string): Promise<Drawing> => {
    const fallback = dailyHouseFor(day);
    const stored = await kv.get(`paint:daily:${day}`);
    if (stored) {
      const d = await getDrawing(stored);
      if (d) return d;
    }
    let pick: Drawing = { id: fallback.id, cells: fallback.cells, title: fallback.title, artist: null };
    if (dayNumber(day) > DAILY_HOUSE) {
      // After the house month: the best-liked community drawing that has not been featured yet.
      const top = await kv.zTop('paint:top', 0, 19);
      for (const t of top) {
        if (t.score < 1) break;
        if ((await isHidden(t.member)) || (await kv.hGet(`paint:meta:${t.member}`, 'featured'))) continue;
        const d = await getDrawing(t.member);
        if (!d) continue;
        pick = d;
        await kv.hSet(`paint:meta:${t.member}`, { featured: day });
        break;
      }
    }
    await kv.set(`paint:daily:${day}`, pick.id);
    return pick;
  };

  const meFor = async (name: string | null): Promise<Me> => {
    if (!name) return { name: null, streak: 0, best: 0, solved: 0, drawn: 0 };
    const u = await kv.hGetAll(`paint:user:${name}`);
    const today = todayUTC(svc.now());
    // A streak is only alive if the last daily solved was today or yesterday.
    const alive = u.lastDay === today || u.lastDay === addDays(today, -1);
    return { name, streak: alive ? num(u.streak) : 0, best: num(u.best), solved: num(u.solved), drawn: num(u.drawn) };
  };

  const statsFor = async (key: string, id: string, user: string | null, mySends: number | null): Promise<Stats> => {
    const [h, likes] = await Promise.all([kv.hGetAll(`paint:stat:${key}`), kv.hGet(`paint:meta:${id}`, 'likes')]);
    const solves = num(h.solves);
    let beat: number | null = null;
    if (mySends !== null && user) {
      const others = solves - 1;
      if (others > 0) beat = Math.round(((await kv.zCount(`paint:sc:${key}`, mySends + 1, 99999)) / others) * 100);
    }
    return {
      solves,
      stars: [num(h.s1), num(h.s2), num(h.s3)],
      avgSends: solves ? Math.round((num(h.sends) / solves) * 10) / 10 : null,
      likes: Math.max(0, num(likes)),
      beat,
    };
  };

  const puzzleOf = (d: Drawing, diff: number, kind: PuzzleKind, day: string | null, user: string | null): Puzzle => ({
    key: `${d.id}~${diff}`,
    id: d.id,
    cells: d.cells,
    title: d.title,
    artist: d.artist,
    kind,
    diff,
    day,
    dayNum: day ? dayNumber(day) : null,
    mine: !!user && d.artist === user,
  });

  const parseKey = async (key: string): Promise<{ drawing: Drawing; diff: number } | null> => {
    const m = /^([a-z0-9-]{1,40})~([123])$/.exec(key);
    if (!m) return null;
    const drawing = await getDrawing(m[1]!);
    return drawing ? { drawing, diff: Number(m[2]) } : null;
  };

  // ---- GET /state : the post's puzzle (daily, or the drawing a post was made for), or ?id= from the gallery
  r.get('/state', async (c) => {
    const user = (await svc.user()).name;
    const today = todayUTC(svc.now());
    const pd = svc.postData();
    const wanted = c.req.query('id') ?? '';
    let drawing: Drawing | null = null;
    let kind: PuzzleKind = 'daily';
    let diff = COMMUNITY_DIFF;
    let day: string | null = null;

    const custom = wanted || pd?.custom || '';
    if (custom) {
      const d = await getDrawing(custom);
      if (d && !(await isHidden(d.id))) {
        drawing = d;
        kind = d.artist === null ? 'house' : 'community';
      }
    }
    if (!drawing) {
      day = pd?.day ?? today;
      drawing = await resolveDaily(day);
      kind = 'daily';
      diff = dailyDiff(day);
    }
    const puzzle = puzzleOf(drawing, diff, kind, day, user);
    const [level, me, saved, liked] = await Promise.all([
      levelFor(drawing, diff),
      meFor(user),
      user ? kv.hGet(`paint:res:${puzzle.key}`, user) : Promise.resolve(undefined),
      user ? kv.hGet(`paint:like:${drawing.id}`, user) : Promise.resolve(undefined),
    ]);
    const parsed = parseJson(saved);
    const result = isResult(parsed) ? parsed : null;
    const stats = await statsFor(puzzle.key, drawing.id, user, result ? result.sends : null);
    const resp: StateResp = { puzzle, level, result, stats, liked: liked === '1', me, today };
    return c.json(resp);
  });

  // ---- POST /solve : replay the submitted moves in the shared simulator; never trust the client's score
  r.post('/solve', async (c) => {
    const b = await body(c);
    const bad = (error: string) => {
      const resp: SolveResp = { ok: false, error };
      return c.json(resp, 400);
    };
    const parsed = await parseKey(str(b.key));
    if (!parsed) return bad('unknown puzzle');
    const moves = Array.isArray(b.moves) ? b.moves : null;
    if (!moves || moves.length === 0 || moves.length > 400 || !moves.every((m): m is number => Number.isInteger(m))) return bad('bad moves');
    const { drawing, diff } = parsed;
    const cells = decodeCells(drawing.cells);
    if (!cells) return bad('bad drawing');
    const level = await levelFor(drawing, diff);

    let sim = initSim(cells, level);
    const opening: string[] = [];
    for (const m of moves) {
      const step = applyMove(cells, level, sim, m);
      if (!step.ok || step.jam || !step.cart) return bad('those moves do not finish the picture');
      if (opening.length < 3) opening.push(`${colorName(step.cart.color)} ${step.cart.shots}`);
      sim = step.sim;
    }
    if (sim.left !== 0 || sim.sends < cartCount(level)) return bad('those moves do not finish the picture');

    const result: Result = {
      sends: sim.sends,
      par: level.par,
      stars: starsFor(sim.sends, level.par),
      undos: int(b.undos, 0, 999),
      ms: int(b.ms, 0, 3600000),
      opening: opening.join(', then '),
    };

    const user = (await svc.user()).name;
    let improved = false;
    if (user) {
      const key = `${drawing.id}~${diff}`;
      const prev = parseJson(await kv.hGet(`paint:res:${key}`, user));
      const before = isResult(prev) ? prev : null;
      if (!before) {
        improved = true;
        await kv.hSet(`paint:res:${key}`, { [user]: JSON.stringify(result) });
        await kv.zAdd(`paint:sc:${key}`, { member: user, score: result.sends });
        await kv.hIncrBy(`paint:stat:${key}`, 'solves', 1);
        await kv.hIncrBy(`paint:stat:${key}`, 'sends', result.sends);
        await kv.hIncrBy(`paint:stat:${key}`, `s${result.stars}`, 1);
        await kv.hIncrBy(`paint:user:${user}`, 'solved', 1);
        // Streak: counts dailies, keyed to the post's own day.
        const day = str(b.day);
        if (/^\d{4}-\d{2}-\d{2}$/.test(day) && (await kv.get(`paint:daily:${day}`)) === drawing.id && dailyDiff(day) === diff) {
          const u = await kv.hGetAll(`paint:user:${user}`);
          const last = u.lastDay ?? '';
          if (day > last) {
            const streak = last === addDays(day, -1) ? num(u.streak) + 1 : 1;
            await kv.hSet(`paint:user:${user}`, { streak: String(streak), lastDay: day, best: String(Math.max(streak, num(u.best))) });
          }
        }
      } else if (result.sends < before.sends) {
        improved = true;
        await kv.hSet(`paint:res:${key}`, { [user]: JSON.stringify(result) });
        await kv.zAdd(`paint:sc:${key}`, { member: user, score: result.sends });
        await kv.hIncrBy(`paint:stat:${key}`, 'sends', result.sends - before.sends);
        if (result.stars !== before.stars) {
          await kv.hIncrBy(`paint:stat:${key}`, `s${before.stars}`, -1);
          await kv.hIncrBy(`paint:stat:${key}`, `s${result.stars}`, 1);
        }
      }
      const best = improved || !before ? result : before;
      const resp: SolveResp = { ok: true, result: best, stats: await statsFor(key, drawing.id, user, best.sends), me: await meFor(user), improved };
      return c.json(resp);
    }
    const resp: SolveResp = { ok: true, result, stats: await statsFor(`${drawing.id}~${diff}`, drawing.id, null, null), me: await meFor(null), improved: false };
    return c.json(resp);
  });

  // ---- POST /drawing : a player's picture becomes a level for everyone
  r.post('/drawing', async (c) => {
    const b = await body(c);
    const no = (error: string, status: 400 | 401 | 429 = 400) => {
      const resp: DrawingResp = { ok: false, error };
      return c.json(resp, status);
    };
    const user = (await svc.user()).name;
    if (!user) return no('Log in to Reddit to add your drawing.', 401);
    const cells = decodeCells(str(b.cells));
    const q = checkDrawing(cells);
    if (!cells || !q.ok) return no(q.problem ?? 'That drawing cannot become a puzzle yet.');
    const t = checkTitle(b.title);
    if (!t.ok) return no(t.problem ?? 'Give it a short title.');

    const encoded = encodeCells(cells);
    const id = `u-${hashString(encoded).toString(36)}${hashString('x' + encoded).toString(36).slice(0, 3)}`;
    const existing = await getDrawing(id);
    const level = generateLevel(cells, COMMUNITY_DIFF);
    if (existing) {
      const resp: DrawingResp = { ok: true, id, carts: cartCount(level), already: true };
      return c.json(resp);
    }
    if (HOUSE.some((h) => h.cells === encoded)) return no('That one is already in the house sketchbook. Draw your own!');

    const today = todayUTC(svc.now());
    const made = await kv.hIncrBy(`paint:user:${user}`, `d:${today}`, 1);
    if (made > DRAWINGS_PER_DAY) return no(`That is ${DRAWINGS_PER_DAY} drawings today. Come back tomorrow with fresh ideas.`, 429);

    const at = svc.now().getTime();
    await kv.hSet(`paint:drawing:${id}`, { cells: encoded, title: t.title, artist: user, at: String(at) });
    await kv.set(`paint:lvl:${LEVEL_VERSION}:${id}~${COMMUNITY_DIFF}`, JSON.stringify(level));
    await kv.zAdd('paint:fresh', { member: id, score: at });
    await kv.zAdd('paint:top', { member: id, score: 0 });
    await kv.zAdd(`paint:by:${user}`, { member: id, score: at });
    await kv.hIncrBy(`paint:user:${user}`, 'drawn', 1);
    const resp: DrawingResp = { ok: true, id, carts: cartCount(level), already: false };
    return c.json(resp);
  });

  // ---- GET /community : drawings to play after the daily
  r.get('/community', async (c) => {
    const user = (await svc.user()).name;
    const [fresh, top, mine, hidden] = await Promise.all([
      kv.zTop('paint:fresh', 0, 23),
      kv.zTop('paint:top', 0, 11),
      user ? kv.zTop(`paint:by:${user}`, 0, 11) : Promise.resolve([]),
      kv.hGetAll('paint:hidden'),
    ]);

    const tile = async (id: string): Promise<Tile | null> => {
      const d = await getDrawing(id);
      if (!d) return null;
      const own = !!user && d.artist === user;
      if (hidden[id] === '1' && !own) return null;
      if (user && !own && (await kv.hGet(`paint:rep:${id}`, user)) === '1') return null;
      const key = `${id}~${COMMUNITY_DIFF}`;
      const [meta, stat, res] = await Promise.all([
        kv.hGet(`paint:meta:${id}`, 'likes'),
        kv.hGet(`paint:stat:${key}`, 'solves'),
        user ? kv.hGet(`paint:res:${key}`, user) : Promise.resolve(undefined),
      ]);
      const parsed = parseJson(res);
      return {
        id,
        cells: d.cells,
        title: d.title,
        artist: d.artist,
        kind: d.artist === null ? 'house' : 'community',
        likes: Math.max(0, num(meta)),
        solves: num(stat),
        myStars: isResult(parsed) ? parsed.stars : 0,
        mine: own,
      };
    };
    const tiles = async (ids: string[]): Promise<Tile[]> => {
      const all = await Promise.all(ids.map(tile));
      return all.filter((t): t is Tile => t !== null);
    };

    const topIds = top.filter((t) => t.score > 0).map((t) => t.member);
    const resp: CommunityResp = {
      fresh: (await tiles(fresh.map((t) => t.member).filter((id) => !topIds.slice(0, 6).includes(id)))).filter((t) => !t.mine).slice(0, 12),
      top: (await tiles(topIds)).filter((t) => !t.mine).slice(0, 6),
      house: await tiles(HOUSE.slice(DAILY_HOUSE).map((h) => h.id)),
      mine: await tiles(mine.map((t) => t.member)),
    };
    return c.json(resp);
  });

  // ---- POST /like
  r.post('/like', async (c) => {
    const b = await body(c);
    const user = (await svc.user()).name;
    const d = await getDrawing(str(b.id));
    if (!user || !d) {
      const resp: LikeResp = { ok: false, liked: false, likes: 0 };
      return c.json(resp, user ? 400 : 401);
    }
    const on = b.on !== false;
    const was = (await kv.hGet(`paint:like:${d.id}`, user)) === '1';
    let likes = num(await kv.hGet(`paint:meta:${d.id}`, 'likes'));
    if (on !== was) {
      await kv.hSet(`paint:like:${d.id}`, { [user]: on ? '1' : '0' });
      likes = Math.max(0, await kv.hIncrBy(`paint:meta:${d.id}`, 'likes', on ? 1 : -1));
      if (d.artist !== null) await kv.zAdd('paint:top', { member: d.id, score: likes });
    }
    const resp: LikeResp = { ok: true, liked: on, likes };
    return c.json(resp);
  });

  // ---- POST /report : hidden for the reporter at once, for everyone after a few reports
  r.post('/report', async (c) => {
    const b = await body(c);
    const user = (await svc.user()).name;
    const d = await getDrawing(str(b.id));
    const fail = (error: string, status: 400 | 401) => {
      const resp: SimpleResp = { ok: false, error };
      return c.json(resp, status);
    };
    if (!user) return fail('Log in to Reddit to report a drawing.', 401);
    if (!d || d.artist === null) return fail('Nothing to report here.', 400);
    if (d.artist === user) return fail('That one is yours.', 400);
    if ((await kv.hGet(`paint:rep:${d.id}`, user)) !== '1') {
      await kv.hSet(`paint:rep:${d.id}`, { [user]: '1' });
      const count = await kv.hIncrBy(`paint:meta:${d.id}`, 'reports', 1);
      if (count >= REPORTS_TO_HIDE) await kv.hSet('paint:hidden', { [d.id]: '1' });
    }
    const resp: SimpleResp = { ok: true };
    return c.json(resp);
  });

  // ---- POST /comment : only ever called from the explicit "Comment my result" button
  r.post('/comment', async (c) => {
    const b = await body(c);
    const user = (await svc.user()).name;
    const fail = (error: string, status: 400 | 401) => {
      const resp: SimpleResp = { ok: false, error };
      return c.json(resp, status);
    };
    if (!user) return fail('Log in to Reddit to comment.', 401);
    const parsed = await parseKey(str(b.key));
    if (!parsed) return fail('unknown puzzle', 400);
    const key = `${parsed.drawing.id}~${parsed.diff}`;
    const saved = parseJson(await kv.hGet(`paint:res:${key}`, user));
    if (!isResult(saved)) return fail('Finish the picture first.', 400);
    if ((await kv.hGet(`paint:cm:${key}`, user)) === '1') return fail('You already commented this result.', 400);
    const day = str(b.day);
    const isDaily = /^\d{4}-\d{2}-\d{2}$/.test(day) && (await kv.get(`paint:daily:${day}`)) === parsed.drawing.id;
    const text = commentText(
      { kind: isDaily ? 'daily' : 'community', dayNum: isDaily ? dayNumber(day) : null, title: parsed.drawing.title, artist: parsed.drawing.artist },
      saved
    );
    try {
      const ok = await svc.commentAsUser(text, { scoreOnly: true });
      if (!ok) return fail('Could not post the comment here.', 400);
    } catch (e) {
      console.error('paint comment failed', e);
      return fail('Reddit did not accept the comment.', 400);
    }
    await kv.hSet(`paint:cm:${key}`, { [user]: '1' });
    const resp: SimpleResp = { ok: true, text };
    return c.json(resp);
  });

  // ---- POST /post : the artist may turn their own drawing into its own post (explicit button, once a day)
  r.post('/post', async (c) => {
    const b = await body(c);
    const user = (await svc.user()).name;
    const fail = (error: string, status: 400 | 401 | 429) => {
      const resp: SimpleResp = { ok: false, error };
      return c.json(resp, status);
    };
    if (!user) return fail('Log in to Reddit first.', 401);
    const d = await getDrawing(str(b.id));
    if (!d || d.artist !== user) return fail('You can only post your own drawing.', 400);
    if (await isHidden(d.id)) return fail('That drawing is not available.', 400);
    if (await kv.hGet(`paint:meta:${d.id}`, 'post')) return fail('That drawing already has its own post.', 400);
    const today = todayUTC(svc.now());
    const n = await kv.hIncrBy(`paint:user:${user}`, `p:${today}`, 1);
    if (n > POSTS_PER_DAY) return fail('One drawing post a day. Your drawing is still in the gallery for everyone.', 429);
    try {
      const postId = await svc.createPost({ game: 'paint', title: `Paint Line: can you finish “${d.title}” by u/${user}?`, day: today, custom: d.id });
      await kv.hSet(`paint:meta:${d.id}`, { post: postId });
      const resp: SimpleResp = { ok: true, url: `https://reddit.com/r/${svc.subreddit()}/comments/${postId.replace(/^t3_/, '')}` };
      return c.json(resp);
    } catch (e) {
      console.error('paint post failed', e);
      await kv.hIncrBy(`paint:user:${user}`, `p:${today}`, -1);
      return fail('Could not create the post.', 400);
    }
  });

  return r;
};
