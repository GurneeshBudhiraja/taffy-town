import { Hono } from 'hono';
import { addDays, dayNumber, makeRng, todayUTC } from '../../shared/core';
import type { Cameo } from '../../shared/cafe/types';
import { SPECIES, TRAITS } from '../../shared/cafe/types';
import { ROLES } from '../../shared/cafe/api';
import type { BoardCat, BoardCatId, BoardEntry, BoardResponse, CardResponse, CommentResponse, Crowd, GuestResponse, Result, SolveResponse, StateResponse, Streak } from '../../shared/cafe/api';
import { cleanGuestName } from '../../shared/cafe/cast';
import { generatePuzzle, validCameo } from '../../shared/cafe/generate';
import { formatTime, replay, scoreOf, starsFor } from '../../shared/cafe/play';
import type { Services } from '../services';

// Storage (keys start with the game prefix: "cafe:" for Cafe Chaos, "lunch:" for Lunch Bunch)
//   cafe:{day}:cameos        string  JSON Cameo[]; the player-made guests in this day's puzzle, frozen on first use
//   cafe:{day}:start         hash    user -> ms when they first opened the puzzle
//   cafe:{day}:res           hash    user -> JSON Result
//   cafe:{day}:score         zset    user -> moves*100000 + seconds (lower is better)
//   cafe:{day}:stats         hash    solved, flawless, moves (sum), g0..g8 (grumble counts per guest)
//   cafe:user:{name}         hash    streak, best, last (day), total
//   cafe:guests:{day}        hash    user -> JSON Cameo made on that day
//   cafe:guestby:{name}      string  JSON Cameo (the player's latest guest)

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_GUESTS_PER_DAY = 400;
const CAMEO_LOOKBACK = 5;

const parse = <T>(raw: string | undefined): T | null => {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
};

/** Routes for this game, mounted at /api/cafe. Reach the platform only through `svc`. */
export const cafeRoutes = (svc: Services, opts: { ns?: string; title?: string } = {}) => {
  const NS = opts.ns ?? 'cafe';
  const TITLE = opts.title ?? 'Cafe Chaos';
  const r = new Hono();

  const dayOf = (): string => {
    const d = svc.postData()?.day;
    return d && DAY_RE.test(d) ? d : todayUTC(svc.now());
  };

  /** Player-made guests for a day's puzzle. Chosen once from guests made on the days before, then frozen. */
  const cameosFor = async (day: string): Promise<Cameo[]> => {
    const key = `${NS}:${day}:cameos`;
    const stored = parse<Cameo[]>(await svc.kv.get(key));
    if (stored) return stored.filter(validCameo);
    const rng = makeRng(`${NS}:cameo:${day}`);
    const picked: Cameo[] = [];
    for (let back = 1; back <= CAMEO_LOOKBACK && picked.length < 2; back++) {
      const all = await svc.kv.hGetAll(`${NS}:guests:${addDays(day, -back)}`);
      const pool = Object.keys(all)
        .sort()
        .map((u) => parse<Cameo>(all[u]))
        .filter((c): c is Cameo => !!c && validCameo(c));
      for (const c of rng.shuffle(pool)) {
        if (picked.length >= 2) break;
        if (picked.some((o) => o.by === c.by || (o.species === c.species && o.tint === c.tint) || o.name.toLowerCase() === c.name.toLowerCase())) continue;
        picked.push(c);
      }
    }
    await svc.kv.set(key, JSON.stringify(picked));
    return picked;
  };

  const streakOf = async (name: string | null): Promise<Streak> => {
    if (!name) return { current: 0, best: 0, total: 0 };
    const h = await svc.kv.hGetAll(`${NS}:user:${name}`);
    const today = todayUTC(svc.now());
    const alive = h.last === today || h.last === addDays(today, -1);
    return { current: alive ? Number(h.streak ?? 0) : 0, best: Number(h.best ?? 0), total: Number(h.total ?? 0) };
  };

  const crowdOf = async (day: string, guestCount: number, mine: { score: number; recorded: boolean } | null): Promise<Crowd> => {
    const [stats, started, total] = await Promise.all([svc.kv.hGetAll(`${NS}:${day}:stats`), svc.kv.hLen(`${NS}:${day}:start`), svc.kv.zCard(`${NS}:${day}:score`)]);
    const solved = Number(stats.solved ?? 0);
    let beat: number | null = null;
    if (mine) {
      const others = total - (mine.recorded ? 1 : 0);
      if (others > 0) {
        const worse = await svc.kv.zCount(`${NS}:${day}:score`, mine.score + 1, Number.MAX_SAFE_INTEGER);
        beat = Math.round((worse / others) * 100);
      }
    }
    return {
      started: Math.max(started, solved),
      solved,
      flawless: Number(stats.flawless ?? 0),
      avgMoves: solved ? Math.round((Number(stats.moves ?? 0) / solved) * 10) / 10 : 0,
      grumbles: Array.from({ length: guestCount }, (_, i) => Number(stats[`g${i}`] ?? 0)),
      beat,
    };
  };

  r.get('/state', async (c) => {
    const user = await svc.user();
    const day = dayOf();
    const cameos = await cameosFor(day);
    const guestCount = generatePuzzle(day, cameos).guests.length;
    let result: Result | null = null;
    let myGuest: Cameo | null = null;
    if (user.name) {
      if (!(await svc.kv.hGet(`${NS}:${day}:start`, user.name))) await svc.kv.hSet(`${NS}:${day}:start`, { [user.name]: String(svc.now().getTime()) });
      result = parse<Result>(await svc.kv.hGet(`${NS}:${day}:res`, user.name));
      myGuest = parse<Cameo>(await svc.kv.get(`${NS}:guestby:${user.name}`));
    }
    const body: StateResponse = {
      user: user.name,
      day,
      cameos,
      result,
      streak: await streakOf(user.name),
      crowd: await crowdOf(day, guestCount, result ? { score: scoreOf(result.moves, result.seconds), recorded: true } : null),
      myGuest,
    };
    return c.json(body);
  });

  // For the inline feed card: read-only (unlike /state it does not mark the player as started).
  r.get('/card', async (c) => {
    const user = await svc.user();
    const day = dayOf();
    const result = user.name ? parse<Result>(await svc.kv.hGet(`${NS}:${day}:res`, user.name)) : null;
    const guestCount = generatePuzzle(day, await cameosFor(day)).guests.length;
    const crowd = await crowdOf(day, guestCount, null);
    const body: CardResponse = {
      user: user.name,
      result: result ? { stars: result.stars, moves: result.moves, seconds: result.seconds } : null,
      streak: (await streakOf(user.name)).current,
      solved: crowd.solved,
    };
    return c.json(body);
  });

  r.post('/solve', async (c) => {
    const user = await svc.user();
    const day = dayOf();
    const body = await c.req.json().catch(() => null);
    const bad = (error: string) => c.json<SolveResponse>({ ok: false, error }, 400);
    if (!body || typeof body !== 'object') return bad('Bad request');
    const puzzle = generatePuzzle(day, await cameosFor(day));
    // Never trust the client: replay the moves on the server's own copy of the puzzle.
    const play = replay(puzzle, (body as { log?: unknown }).log);
    if (!play) return bad('That move list is not valid for today’s puzzle');
    if (!play.solved) return bad('Not everyone is happy yet');

    let seconds = Number((body as { seconds?: unknown }).seconds);
    if (!Number.isFinite(seconds)) seconds = 3600;
    seconds = Math.min(7200, Math.max(Math.ceil(play.log.length * 0.3), Math.round(seconds)));
    const n = puzzle.guests.length;
    const result: Result = {
      moves: play.moves,
      seconds,
      hints: play.hints,
      stars: starsFor(puzzle, play.moves),
      seatOf: play.seatOf,
      grumbled: play.grumbled.map((g, i) => (g ? i : -1)).filter((i) => i >= 0),
    };

    if (!user.name) {
      // Logged-out visitors can play and see how they compare, but leave no record.
      const crowd = await crowdOf(day, n, { score: scoreOf(result.moves, result.seconds), recorded: false });
      return c.json<SolveResponse>({ ok: true, recorded: false, result, streak: { current: 0, best: 0, total: 0 }, crowd });
    }

    const existing = parse<Result>(await svc.kv.hGet(`${NS}:${day}:res`, user.name));
    if (existing) {
      // First finish counts. Replays are for fun.
      const crowd = await crowdOf(day, n, { score: scoreOf(existing.moves, existing.seconds), recorded: true });
      return c.json<SolveResponse>({ ok: true, recorded: false, result: existing, streak: await streakOf(user.name), crowd });
    }

    // The clock cannot have run longer than the time since this player first opened the puzzle.
    const startedAt = Number(await svc.kv.hGet(`${NS}:${day}:start`, user.name));
    const elapsed = (svc.now().getTime() - startedAt) / 1000;
    if (Number.isFinite(elapsed) && elapsed >= 1) result.seconds = Math.min(result.seconds, Math.ceil(elapsed) + 2);

    await svc.kv.hSet(`${NS}:${day}:res`, { [user.name]: JSON.stringify(result) });
    await svc.kv.zAdd(`${NS}:${day}:score`, { member: user.name, score: scoreOf(result.moves, result.seconds) });
    const statsKey = `${NS}:${day}:stats`;
    await svc.kv.hIncrBy(statsKey, 'solved', 1);
    await svc.kv.hIncrBy(statsKey, 'moves', result.moves);
    if (result.moves <= n && result.hints === 0) await svc.kv.hIncrBy(statsKey, 'flawless', 1);
    for (const g of result.grumbled) await svc.kv.hIncrBy(statsKey, `g${g}`, 1);

    const userKey = `${NS}:user:${user.name}`;
    const h = await svc.kv.hGetAll(userKey);
    const today = todayUTC(svc.now());
    let streak = Number(h.streak ?? 0);
    let last = h.last ?? '';
    if (day === today && last !== today) {
      streak = last === addDays(today, -1) ? streak + 1 : 1;
      last = today;
    }
    const best = Math.max(Number(h.best ?? 0), streak);
    await svc.kv.hSet(userKey, { streak: String(streak), best: String(best), last, total: String(Number(h.total ?? 0) + 1) });
    await recordBoards(day, user.name, result, streak);

    const crowd = await crowdOf(day, n, { score: scoreOf(result.moves, result.seconds), recorded: true });
    return c.json<SolveResponse>({ ok: true, recorded: true, result, streak: await streakOf(user.name), crowd });
  });

  // -------------------------------------------------------------------------------------------
  // Leaderboards. Sorted sets keep the highest score first, so "lower is better" is stored negated.
  //   {NS}:{day}:lb:time    -(seconds + 10 per hint)
  //   {NS}:{day}:lb:moves   -(moves * 10000 + seconds)
  //   {NS}:{day}:lb:first   -(finish time in ms)
  //   {NS}:streaks          current streak (checked for staleness when read)
  //   {NS}:{day}:milestones hash user -> streak reached that day (3, 7, 14, 30, 50, 100)
  const MILESTONES = [3, 7, 14, 30, 50, 100];
  const recordBoards = async (day: string, name: string, result: Result, streak: number): Promise<void> => {
    await svc.kv.zAdd(`${NS}:${day}:lb:time`, { member: name, score: -(result.seconds + result.hints * 10) });
    await svc.kv.zAdd(`${NS}:${day}:lb:moves`, { member: name, score: -(result.moves * 10000 + result.seconds) });
    await svc.kv.zAdd(`${NS}:${day}:lb:first`, { member: name, score: -svc.now().getTime() });
    await svc.kv.zAdd(`${NS}:streaks`, { member: name, score: streak });
    if (MILESTONES.includes(streak)) await svc.kv.hSet(`${NS}:${day}:milestones`, { [name]: String(streak) });
  };

  const boardFor = async (day: string, me: string | null, size = 5): Promise<BoardResponse> => {
    const cats: BoardCat[] = [];
    for (const id of ['time', 'moves', 'first'] as BoardCatId[]) {
      const key = `${NS}:${day}:lb:${id}`;
      const top = (await svc.kv.zTop(key, 0, size - 1)).map((m) => ({ name: m.member, value: id === 'moves' ? Math.floor(-m.score / 10000) : id === 'first' ? -m.score : -m.score }));
      let mine: BoardCat['mine'] = null;
      if (me) {
        const [rank, score] = await Promise.all([svc.kv.zRevRank(key, me), svc.kv.zScore(key, me)]);
        if (rank !== undefined && score !== undefined) mine = { rank: rank + 1, value: id === 'moves' ? Math.floor(-score / 10000) : -score };
      }
      cats.push({ id, top, mine });
    }
    // Streaks: only streaks still alive count.
    const streakTop: BoardEntry[] = [];
    for (const m of await svc.kv.zTop(`${NS}:streaks`, 0, 30)) {
      const st = await streakOf(m.member);
      if (st.current > 0) streakTop.push({ name: m.member, value: st.current });
      if (streakTop.length >= size) break;
    }
    streakTop.sort((a, b) => b.value - a.value);
    const myStreak = me ? (await streakOf(me)).current : 0;
    cats.push({ id: 'streak', top: streakTop, mine: me && myStreak > 0 ? { rank: streakTop.findIndex((e) => e.name === me) + 1 || 0, value: myStreak } : null });
    const ms = await svc.kv.hGetAll(`${NS}:${day}:milestones`);
    const milestones = Object.entries(ms).map(([name, v]) => ({ name, value: Number(v) })).sort((a, b) => b.value - a.value);
    return { day, players: await svc.kv.zCard(`${NS}:${day}:lb:time`), cats, milestones };
  };

  r.get('/board', async (c) => {
    const user = await svc.user();
    const q = c.req.query('day');
    const day = q && DAY_RE.test(q) && (q === dayOf() || q === addDays(dayOf(), -1)) ? q : dayOf();
    return c.json(await boardFor(day, user.name));
  });

  r.get('/results', async (c) => {
    const user = await svc.user();
    const day = dayOf();
    const guestCount = generatePuzzle(day, await cameosFor(day)).guests.length;
    const mine = user.name ? parse<Result>(await svc.kv.hGet(`${NS}:${day}:res`, user.name)) : null;
    return c.json(await crowdOf(day, guestCount, mine ? { score: scoreOf(mine.moves, mine.seconds), recorded: true } : null));
  });

  // A player sends a guest of their own to a later day's puzzle. Structured choices only; the
  // name is the one piece of free text and goes through cleanGuestName.
  r.post('/guest', async (c) => {
    const user = await svc.user();
    const no = (error: string, status: 400 | 401 | 403 = 400) => c.json<GuestResponse>({ ok: false, error }, status);
    if (!user.name) return no('Log in to send a guest', 401);
    const day = dayOf();
    if (!(await svc.kv.hGet(`${NS}:${day}:res`, user.name))) return no('Seat today’s guests first', 403);
    const body = (await c.req.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body) return no('Bad request');
    const name = cleanGuestName(String(body.name ?? ''));
    if (!name) return no('Pick a name of 2–10 letters (and keep it friendly)');
    const species = SPECIES.find((s) => s === body.species);
    const trait = TRAITS.find((t) => t === body.trait);
    const tint = Number(body.tint);
    const acc = Number(body.acc);
    if (!species || !trait) return no('Pick a shape and a wish');
    const guest: Cameo = { name, species, tint, acc, trait, by: user.name };
    if (!validCameo(guest)) return no('That guest does not look right');
    const today = todayUTC(svc.now());
    const key = `${NS}:guests:${today}`;
    if (!(await svc.kv.hGet(key, user.name)) && (await svc.kv.hLen(key)) >= MAX_GUESTS_PER_DAY) return no('The guest list is full for today. Try again tomorrow');
    await svc.kv.hSet(key, { [user.name]: JSON.stringify(guest) });
    await svc.kv.set(`${NS}:guestby:${user.name}`, JSON.stringify(guest));
    return c.json<GuestResponse>({ ok: true, guest, arrives: addDays(today, 1) });
  });

  // Only ever called from the clearly labelled "Post as a comment" button.
  r.post('/comment', async (c) => {
    const user = await svc.user();
    const no = (error: string, status: 400 | 401 | 403 = 400) => c.json<CommentResponse>({ ok: false, error }, status);
    if (!user.name) return no('Log in to comment', 401);
    const day = dayOf();
    const result = parse<Result>(await svc.kv.hGet(`${NS}:${day}:res`, user.name));
    if (!result) return no('Finish the puzzle first', 403);
    if (result.commented) return no('You already posted your result');
    const body = (await c.req.json().catch(() => null)) as { note?: unknown } | null;
    const note = String(body?.note ?? '')
      .replace(/[\u0000-\u001f]+/g, ' ')
      .trim()
      .slice(0, 200);
    const puzzle = generatePuzzle(day, await cameosFor(day));
    const fussy = result.grumbled.map((g) => puzzle.guests[g]?.name).filter(Boolean);
    const stars = '★'.repeat(result.stars) + '☆'.repeat(3 - result.stars);
    const lines = [
      `${TITLE} #${dayNumber(day)} · ${puzzle.scene.title}: seated all ${puzzle.guests.length} guests in ${result.moves} moves (${formatTime(result.seconds)}) ${stars}`,
      fussy.length ? `Grumbled at me: ${fussy.slice(0, 3).join(', ')}${fussy.length > 3 ? '…' : ''}.` : 'Nobody grumbled once.',
    ];
    if (note) lines.push(note);
    let ok = false;
    try {
      ok = await svc.commentAsUser(lines.join('\n\n'), { scoreOnly: true });
    } catch (e) {
      console.error('cafe comment failed', e);
    }
    if (!ok) return no('Reddit would not take the comment. Try again later');
    await svc.kv.hSet(`${NS}:${day}:res`, { [user.name]: JSON.stringify({ ...result, commented: true }) });
    return c.json<CommentResponse>({ ok: true });
  });

  return r;
};

/** The daily recap for a seating game: yesterday's role winners and new streaks, as post text. */
export const seatingRecap = async (svc: Services, ns: string, title: string, day: string): Promise<{ text: string; winners: { name: string; role: string }[] } | null> => {
  const players = await svc.kv.zCard(`${ns}:${day}:lb:time`);
  if (!players) return null;
  const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  // One role per person, so more players get a moment: if the best is already honoured, the next best takes it.
  const taken = new Set<string>();
  const winners: { name: string; role: string }[] = [];
  const lines: string[] = [`🍱 **${title} #${dayNumber(day)}: yesterday's staff of the day.** ${players} ${players === 1 ? 'player' : 'players'} seated the whole bunch.`, ''];
  const award = (id: BoardCatId, name: string, detail: string) => {
    taken.add(name);
    lines.push(`${ROLES[id].emoji} **${ROLES[id].title}:** u/${name}${detail}`);
    winners.push({ name, role: `${ROLES[id].emoji} ${ROLES[id].title}` });
  };
  for (const id of ['time', 'moves', 'first'] as BoardCatId[]) {
    const pick = (await svc.kv.zTop(`${ns}:${day}:lb:${id}`, 0, 9)).find((m) => !taken.has(m.member));
    if (!pick) continue;
    award(id, pick.member, id === 'time' ? ` (${fmt(-pick.score)})` : id === 'moves' ? ` (${Math.floor(-pick.score / 10000)} moves)` : ', first to finish');
  }
  // Longest streak still alive (at least two days).
  for (const m of await svc.kv.zTop(`${ns}:streaks`, 0, 30)) {
    if (taken.has(m.member)) continue;
    const h = await svc.kv.hGetAll(`${ns}:user:${m.member}`);
    const n = Number(h.streak ?? 0);
    if (n >= 2 && (h.last === day || h.last === addDays(day, 1))) {
      award('streak', m.member, ` (${n} days in a row)`);
      break;
    }
  }
  const ms = Object.entries(await svc.kv.hGetAll(`${ns}:${day}:milestones`)).sort((a, b) => Number(b[1]) - Number(a[1]));
  if (ms.length) {
    lines.push('', `New streaks: ${ms.slice(0, 6).map(([n, v]) => `u/${n} hit ${v} days`).join(', ')}${ms.length > 6 ? ' and more' : ''}. 🎉`);
  }
  lines.push('', 'Today’s lunch is served. Can you take a role?');
  return { text: lines.join('\n'), winners };
};
