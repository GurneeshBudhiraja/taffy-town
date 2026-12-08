// The Candy Lab's server side: entries, the taste test's votes, and picking each day's winner.
// Votes happen only here, inside the game (one place, one rule: three votes a day, never your own).
import { Hono } from 'hono';
import { GAME_TITLE, dayNumber } from '../shared/core';
import type { LabOp, LabState } from '../shared/farm/api';
import {
  GRANNY,
  ROYALTY_CAP,
  ROYALTY_PER_CRATE,
  VOTES_PER_DAY,
  cleanRecipe,
  contestFor,
  contestNow,
  grannyEntries,
  nameOf,
  pickWinner,
  sameCandy,
  type Invention,
} from '../shared/farm/lab';
import { inboxKey } from './farm';
import type { Services } from './services';

const entriesKey = (day: string) => `lab:e:${day}`;
const votesKey = (day: string) => `lab:v:${day}`;
const byKey = (day: string) => `lab:by:${day}`;
const votedKey = (day: string) => `lab:mv:${day}`;
const winKey = (day: string) => `lab:win:${day}`;
const royaltyKey = (day: string) => `lab:roy:${day}`;
const HALL = 'lab:hall';
const SEQ = 'lab:seq';
/** Entries a contest takes at most (keeps one day's reads small). */
const MAX_ENTRIES = 500;

/** One contest's entries with their votes, Granny's included, most votes first. */
export const entriesFor = async (svc: Services, day: string): Promise<Invention[]> => {
  const [raw, votes] = await Promise.all([svc.kv.hGetAll(entriesKey(day)), svc.kv.zTop(votesKey(day), 0, MAX_ENTRIES + 10)]);
  const count = new Map(votes.map((m) => [m.member, m.score]));
  const players = Object.values(raw).flatMap((s) => {
    try {
      return [JSON.parse(s) as Invention];
    } catch {
      return [];
    }
  });
  return [...grannyEntries(day), ...players]
    .map((e) => ({ ...e, votes: count.get(e.id) ?? 0 }))
    .sort((a, b) => b.votes - a.votes || a.at - b.at);
};

/**
 * The Candy of the Day for a day: the winner of the day before's contest, worked out once and kept.
 * Called by the daily job and, in case it has not run yet, by anyone who opens the Lab or a farm.
 */
export const candyOfTheDay = async (svc: Services, day: string): Promise<Invention | null> => {
  const kept = await svc.kv.get(winKey(day));
  if (kept) return JSON.parse(kept) as Invention;
  const contest = contestFor(day);
  // A contest that is still open has no winner yet (a clock that runs ahead must not settle it early).
  if (contestNow(svc.now().getTime()).day <= contest) return null;
  const win = pickWinner(await entriesFor(svc, contest));
  if (!win) return null;
  const out: Invention = { ...win, won: day };
  await svc.kv.set(winKey(day), JSON.stringify(out));
  await svc.kv.zAdd(HALL, { member: day, score: dayNumber(day) });
  return out;
};

const hall = async (svc: Services, n: number): Promise<Invention[]> => {
  const days = await svc.kv.zTop(HALL, 0, n - 1);
  const raw = await Promise.all(days.map((d) => svc.kv.get(winKey(d.member))));
  return raw.flatMap((r) => (r ? [JSON.parse(r) as Invention] : []));
};

const votedBy = async (svc: Services, day: string, user: string | null): Promise<string[]> => {
  if (!user) return [];
  const raw = await svc.kv.hGet(votedKey(day), user);
  return raw ? (JSON.parse(raw) as string[]) : [];
};

const state = async (svc: Services, user: string | null): Promise<LabState> => {
  const now = svc.now().getTime();
  const { day, closesAt } = contestNow(now);
  const [cotd, entries, voted, mine, past] = await Promise.all([
    candyOfTheDay(svc, day),
    entriesFor(svc, day),
    votedBy(svc, day, user),
    user ? svc.kv.hGet(byKey(day), user) : Promise.resolve(undefined),
    hall(svc, 12),
  ]);
  return { now, day, closesAt, cotd, entries, mine: mine ?? null, voted, votesLeft: Math.max(0, VOTES_PER_DAY - voted.length), hall: past, canPlay: !!user };
};

/**
 * Pays the inventor of today's Candy of the Day for crates of it delivered (by anyone, the inventor
 * included), up to the daily cap. The coins wait in the inventor's inbox like stall sales.
 */
export const payRoyalty = async (svc: Services, day: string, crates: number): Promise<void> => {
  if (crates <= 0) return;
  const cotd = await candyOfTheDay(svc, day);
  if (!cotd || cotd.house) return;
  const paid = Number((await svc.kv.get(royaltyKey(day))) ?? 0);
  const coins = Math.min(crates * ROYALTY_PER_CRATE, ROYALTY_CAP - paid);
  if (coins <= 0) return;
  await svc.kv.incrBy(royaltyKey(day), coins);
  await svc.kv.hIncrBy(inboxKey(cotd.by), 'coins', coins);
  await svc.kv.hIncrBy(inboxKey(cotd.by), 'royalty', coins);
};

/** The daily post's title, and the app's comment on it, naming the Candy of the Day and its inventor. */
export const dailyPostText = (day: string, cotd: Invention | null): { title: string; comment: string | null } => {
  const base = `${GAME_TITLE} · Day ${dayNumber(day)}`;
  if (!cotd) return { title: base, comment: null };
  const name = nameOf(cotd.recipe);
  const who = cotd.house ? GRANNY : `u/${cotd.by}`;
  const votes = cotd.votes === 1 ? '1 vote' : `${cotd.votes} votes`;
  return {
    title: `${base} · Candy of the Day: ${name} by ${cotd.house ? GRANNY : `u/${cotd.by}`}`,
    comment:
      `🍬 Today's Candy of the Day is **${name}**, invented by ${who} (${votes} in yesterday's taste test). ` +
      `Every farm gets free seeds of it today, and the vans pay double for it.\n\n` +
      `Make your own candy in the Lab: today's taste test closes at 00:00 UTC (7 pm Eastern, 4 pm Pacific), and its winner is tomorrow's Candy of the Day.`,
  };
};

export const labRoutes = (svc: Services) => {
  const r = new Hono();

  r.get('/', async (c) => {
    const { name } = await svc.user();
    return c.json(await state(svc, name));
  });

  const reply = async (user: string | null, ok: boolean, msg: string): Promise<LabOp> => ({ ...(await state(svc, user)), ok, msg });

  r.post('/enter', async (c) => {
    const { name } = await svc.user();
    if (!name) return c.json(await reply(null, false, 'Log in to enter a candy'), 401);
    const body = (await c.req.json().catch(() => ({}))) as { recipe?: unknown };
    const recipe = cleanRecipe(body.recipe);
    if (!recipe) return c.json(await reply(name, false, 'That candy did not mix right. Try again'));
    const now = svc.now().getTime();
    const { day } = contestNow(now);
    if (await svc.kv.hGet(byKey(day), name)) return c.json(await reply(name, false, 'You already entered a candy today. Come back tomorrow for another!'));
    const entries = await entriesFor(svc, day);
    if (entries.length >= MAX_ENTRIES + 3) return c.json(await reply(name, false, "Today's taste test is full. Try again tomorrow!"));
    if (entries.some((e) => sameCandy(e.recipe, recipe))) return c.json(await reply(name, false, 'That exact candy is already in the taste test. Change a colour or the pattern!'));
    const id = `p${await svc.kv.incrBy(SEQ, 1)}`;
    const inv: Invention = { id, by: name, day, recipe, votes: 0, at: now };
    await svc.kv.hSet(entriesKey(day), { [id]: JSON.stringify(inv) });
    await svc.kv.hSet(byKey(day), { [name]: id });
    return c.json(await reply(name, true, `${nameOf(recipe)} is in the taste test!`));
  });

  r.post('/vote', async (c) => {
    const { name } = await svc.user();
    if (!name) return c.json(await reply(null, false, 'Log in to vote'), 401);
    const body = (await c.req.json().catch(() => ({}))) as { id?: unknown };
    const id = typeof body.id === 'string' ? body.id : '';
    const { day } = contestNow(svc.now().getTime());
    const entries = await entriesFor(svc, day);
    const e = entries.find((x) => x.id === id);
    // An entry from a contest that has just closed is not in today's list: the vote does not count there.
    if (!e) return c.json(await reply(name, false, 'That taste test has closed. Vote in today’s!'));
    if (e.by === name) return c.json(await reply(name, false, "You can't vote for your own candy"));
    const voted = await votedBy(svc, day, name);
    if (voted.includes(id)) return c.json(await reply(name, false, 'You already voted for this one'));
    if (voted.length >= VOTES_PER_DAY) return c.json(await reply(name, false, 'No votes left today. New votes tomorrow!'));
    await svc.kv.hSet(votedKey(day), { [name]: JSON.stringify([...voted, id]) });
    await svc.kv.zIncrBy(votesKey(day), id, 1);
    return c.json(await reply(name, true, `You voted for ${nameOf(e.recipe)}`));
  });

  return r;
};

