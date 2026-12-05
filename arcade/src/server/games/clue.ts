// Odd Clue Out: server routes, mounted at /api/clue. Reaches the platform only through `svc`.
//
// The one hard rule here: a bluffer's client must never receive the secret word (or
// anything that confirms it) before that player has made their accusation. So the word
// list is imported on the server only, a bluffer's clue is never checked against the
// word, and their word guess is stored without telling them whether it was right.
import { Hono } from 'hono';
import { addDays, dayNumber, msToNextDay, todayUTC } from '../../shared/core';
import { secretForDay } from '../../shared/clue/daily';
import {
  GUESS_MAX,
  LINEUP_SIZE,
  OVERHEARD,
  PTS,
  REPORTS_TO_HIDE,
  bluffScore,
  checkFormat,
  guessMatches,
  lettersOf,
  norm,
  roleFor,
  sameClue,
  tooCloseToWord,
  trustScore,
  type ClueProblem,
  type Role,
} from '../../shared/clue/rules';
import type { Award, BoardRow, ClueState, LineupClue, MyClue, Phase, Recap, Result, RevealClue, ScoreLine, StateReply, Teaser } from '../../shared/clue/types';
import { CATEGORIES, type Secret } from '../../shared/clue/words';
import type { Services } from '../services';

type ClueRec = { id: string; text: string; role: Role; author: string | null };
type Stats = { shown: number; accused: number; overheard: number; leaked: number };

const HIDDEN_SCORE = -1e9;

const num = (v: string | undefined): number => {
  const n = Number(v ?? 0);
  return Number.isFinite(n) ? n : 0;
};

const shuffled = <T>(arr: readonly T[]): T[] => {
  const out = arr.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
};

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;

const parseLineup = (raw: string | undefined): LineupClue[] => {
  if (!raw) return [];
  try {
    const v: unknown = JSON.parse(raw);
    if (!Array.isArray(v)) return [];
    const out: LineupClue[] = [];
    for (const x of v) if (isRecord(x) && typeof x.id === 'string' && typeof x.text === 'string') out.push({ id: x.id, text: x.text });
    return out;
  } catch {
    return [];
  }
};

export const clueRoutes = (svc: Services) => {
  const r = new Hono();
  const kv = svc.kv;

  // ---- keys -------------------------------------------------------------------------
  const K = {
    seq: (d: string) => `clue:${d}:seq`,
    clues: (d: string) => `clue:${d}:clues`,
    pool: (d: string, role: Role) => `clue:${d}:pool:${role === 'insider' ? 'i' : 'b'}`,
    stats: (d: string) => `clue:${d}:st`,
    player: (d: string, name: string) => `clue:${d}:u:${name}`,
    scores: (d: string) => `clue:${d}:scores`,
    meta: (d: string) => `clue:${d}:meta`,
    fooled: (d: string) => `clue:${d}:fooled`,
    sus: (d: string) => `clue:${d}:sus`,
    hidden: (d: string) => `clue:${d}:hidden`,
    reports: (d: string, id: string) => `clue:${d}:rep:${id}`,
    allTime: 'clue:all:scores',
    user: (name: string) => `clue:user:${name}`,
    suggestions: 'clue:suggest',
  };

  const currentDay = (): string => {
    const d = svc.postData()?.day;
    return d && /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : todayUTC(svc.now());
  };

  // ---- clue records -----------------------------------------------------------------
  const houseRec = (sec: Secret, id: string): ClueRec | null => {
    const m = /^h([ib])(\d+)$/.exec(id);
    if (!m) return null;
    const role: Role = m[1] === 'i' ? 'insider' : 'bluffer';
    const text = (role === 'insider' ? sec.insiders : sec.bluffs)[Number(m[2])];
    return text ? { id, text, role, author: null } : null;
  };

  const getRec = async (day: string, sec: Secret, id: string): Promise<ClueRec | null> => {
    if (id.startsWith('h')) return houseRec(sec, id);
    if (!/^p\d+$/.test(id)) return null;
    const raw = await kv.hGet(K.clues(day), id);
    if (!raw) return null;
    try {
      const v: unknown = JSON.parse(raw);
      if (!isRecord(v) || typeof v.t !== 'string' || typeof v.a !== 'string') return null;
      return { id, text: v.t, role: v.r === 'b' ? 'bluffer' : 'insider', author: v.a };
    } catch {
      return null;
    }
  };

  const getStats = async (day: string, id: string): Promise<Stats> => {
    const key = K.stats(day);
    const [s, a, o, l] = await Promise.all([kv.hGet(key, `${id}:s`), kv.hGet(key, `${id}:a`), kv.hGet(key, `${id}:o`), kv.hGet(key, `${id}:l`)]);
    return { shown: num(s), accused: num(a), overheard: num(o), leaked: num(l) };
  };

  const clueScore = (role: Role, st: Stats): number => (role === 'insider' ? trustScore(st.shown, st.accused, st.leaked) : bluffScore(st.shown, st.accused));

  /** Players' clues for one role, least-shown first, so every clue gets its turn in a line-up. */
  const playerPool = async (day: string, sec: Secret, role: Role, limit: number): Promise<ClueRec[]> => {
    const top = await kv.zTop(K.pool(day, role), 0, limit - 1);
    const live = top.filter((m) => m.score > HIDDEN_SCORE / 2);
    const recs = await Promise.all(live.map((m) => getRec(day, sec, m.member)));
    return recs.filter((x): x is ClueRec => x !== null);
  };

  const houseClues = (sec: Secret, role: Role): ClueRec[] =>
    (role === 'insider' ? sec.insiders : sec.bluffs).map((text, i) => ({ id: `h${role === 'insider' ? 'i' : 'b'}${i}`, text, role, author: null }));

  /**
   * A fair line-up: exactly one bluffer's clue and four insiders' clues, shuffled.
   * Never contains the viewer's own clue, anything they overheard, or two clues that read
   * the same. Real players' clues are used first; the house fills whatever is missing.
   */
  const buildLineup = async (day: string, sec: Secret, me: string | null, avoid: readonly string[]): Promise<LineupClue[]> => {
    const taken: string[] = [...avoid];
    const free = (c: ClueRec) => (c.author === null || c.author !== me) && !taken.some((t) => sameClue(t, c.text));

    const [bluffPlayers, insiderPlayers] = await Promise.all([playerPool(day, sec, 'bluffer', 8), playerPool(day, sec, 'insider', 20)]);

    const bluff = [...shuffled(bluffPlayers.filter(free).slice(0, 4)), ...shuffled(houseClues(sec, 'bluffer'))].find(free);
    if (!bluff) return [];
    taken.push(bluff.text);

    const chosen: ClueRec[] = [];
    for (const c of [...shuffled(insiderPlayers), ...shuffled(houseClues(sec, 'insider'))]) {
      if (chosen.length >= LINEUP_SIZE - 1) break;
      if (!free(c)) continue;
      chosen.push(c);
      taken.push(c.text);
    }
    if (chosen.length < LINEUP_SIZE - 1) return [];
    return shuffled([bluff, ...chosen]).map((c) => ({ id: c.id, text: c.text }));
  };

  /** Two honest clues a bluffer gets to overhear before writing their own. */
  const pickOverheard = async (day: string, sec: Secret, me: string): Promise<ClueRec[]> => {
    const players = (await playerPool(day, sec, 'insider', 20)).filter((c) => c.author !== me);
    const out: ClueRec[] = [];
    for (const c of [...shuffled(players), ...shuffled(houseClues(sec, 'insider'))]) {
      if (out.length >= OVERHEARD) break;
      if (out.some((x) => sameClue(x.text, c.text))) continue;
      out.push(c);
    }
    return out;
  };

  // ---- scores -----------------------------------------------------------------------
  /** Re-score a player after someone judged (or was tipped off by) their clue. */
  const rescore = async (day: string, name: string): Promise<void> => {
    const u = await kv.hGetAll(K.player(day, name));
    if (!u.cid || u.pick === undefined) return; // not on the board until they have judged
    const role: Role = u.role === 'bluffer' ? 'bluffer' : 'insider';
    const total = Math.max(0, num(u.base) + clueScore(role, await getStats(day, u.cid)));
    const delta = total - num(u.tot);
    if (delta === 0) return;
    await Promise.all([
      kv.zAdd(K.scores(day), { member: name, score: total }),
      kv.zIncrBy(K.allTime, name, delta),
      kv.hSet(K.player(day, name), { tot: String(total) }),
    ]);
  };

  const board = async (key: string, me: string | null): Promise<BoardRow[]> =>
    (await kv.zTop(key, 0, 4)).map((m) => ({ name: m.member, score: m.score, me: m.member === me }));

  const awards = async (day: string, sec: Secret): Promise<Award[]> => {
    const out: Award[] = [];
    const hidden = await kv.hGetAll(K.hidden(day));
    const [liar] = await kv.zTop(K.fooled(day), 0, 0);
    if (liar && liar.score >= 1 && !hidden[liar.member]) {
      const rec = await getRec(day, sec, liar.member);
      const st = await getStats(day, liar.member);
      if (rec) out.push({ title: 'Best liar', clue: rec.text, who: rec.author, detail: `fooled ${liar.score} of ${st.shown}` });
    }
    const [sus] = await kv.zTop(K.sus(day), 0, 0);
    if (sus && sus.score >= 1 && !hidden[sus.member]) {
      const rec = await getRec(day, sec, sus.member);
      if (rec) out.push({ title: 'Most suspicious honest clue', clue: rec.text, who: rec.author, detail: `wrongly accused ${sus.score}×` });
    }
    const [eye] = await kv.zTop(K.scores(day), 0, 0);
    if (eye && eye.score > 0) out.push({ title: 'Top of the table', clue: null, who: eye.member, detail: `${eye.score} pts` });
    return out;
  };

  // ---- result (the reveal) ----------------------------------------------------------
  type Played = { role: Role; clue: string; cid: string | null; lineupIds: string[]; pick: string; guess: string | null; gok: boolean };

  const buildResult = async (day: string, sec: Secret, me: string | null, p: Played, flags: { commented: boolean; suggested: boolean }): Promise<Result> => {
    const hidden = await kv.hGetAll(K.hidden(day));
    const recs = (await Promise.all(p.lineupIds.map((id) => getRec(day, sec, id)))).filter((x): x is ClueRec => x !== null);
    const lineup: RevealClue[] = await Promise.all(
      recs.map(async (c) => {
        const st = await getStats(day, c.id);
        const isHidden = !!hidden[c.id];
        const reported = me && c.author ? !!(await kv.hGet(K.reports(day, c.id), me)) : false;
        return {
          id: c.id,
          text: isHidden ? '' : c.text,
          role: c.role,
          author: c.author,
          shown: st.shown,
          accused: st.accused,
          picked: c.id === p.pick,
          hidden: isHidden,
          canReport: !!me && c.author !== null && c.author !== me && !isHidden && !reported,
        };
      })
    );
    const bluff = recs.find((c) => c.role === 'bluffer');
    const picked = recs.find((c) => c.id === p.pick);
    const caught = !!bluff && bluff.id === p.pick;

    const st: Stats = p.cid ? await getStats(day, p.cid) : { shown: 0, accused: 0, overheard: 0, leaked: 0 };
    const myClue: MyClue = { text: p.clue, role: p.role, ...st };

    const lines: ScoreLine[] = [{ label: caught ? 'Spotted the bluffer' : 'Accused an honest clue', points: caught ? PTS.spot : 0 }];
    if (p.role === 'bluffer') {
      lines.push({ label: p.gok ? 'Named the secret word' : p.guess ? 'Wrong guess at the word' : 'No guess at the word', points: p.gok ? PTS.word : 0 });
      lines.push(
        st.shown > 0
          ? { label: `Your bluff fooled ${st.shown - st.accused} of ${st.shown}`, points: bluffScore(st.shown, st.accused) }
          : { label: 'Players your bluff fools', points: 0, pending: true }
      );
    } else {
      lines.push(
        st.shown > 0
          ? { label: `Your clue was trusted by ${st.shown - st.accused} of ${st.shown}`, points: trustScore(st.shown, st.accused, 0) }
          : { label: 'Players who trust your clue', points: 0, pending: true }
      );
      if (st.leaked > 0) lines.push({ label: `Tipped off ${st.leaked} bluffer${st.leaked === 1 ? '' : 's'}`, points: -Math.min(PTS.leakCap, PTS.leak * st.leaked) });
    }
    const total = Math.max(0, lines.reduce((n, l) => n + l.points, 0));

    const [rank, ranked, dayBoard, allTime, aw] = await Promise.all([
      me ? kv.zRevRank(K.scores(day), me) : Promise.resolve(undefined),
      kv.zCard(K.scores(day)),
      board(K.scores(day), me),
      board(K.allTime, me),
      awards(day, sec),
    ]);

    return {
      word: sec.word,
      lineup,
      caught,
      bluffText: bluff?.text ?? '',
      pickText: picked?.text ?? '',
      guess: p.role === 'bluffer' ? { text: p.guess ?? '', ok: p.gok } : null,
      myClue,
      lines,
      total,
      rank: rank === undefined ? null : rank + 1,
      ranked,
      board: dayBoard,
      allTime,
      awards: aw,
      commented: flags.commented,
      suggested: flags.suggested,
    };
  };

  const playedFrom = (u: Record<string, string>): Played | null => {
    if (!u.clue || u.pick === undefined) return null;
    return {
      role: u.role === 'bluffer' ? 'bluffer' : 'insider',
      clue: u.clue,
      cid: u.cid ?? null,
      lineupIds: parseLineup(u.line).map((c) => c.id),
      pick: u.pick,
      guess: u.guess ?? null,
      gok: u.gok === '1',
    };
  };

  // ---- state ------------------------------------------------------------------------
  const todayMeta = async (day: string) => {
    const m = await kv.hGetAll(K.meta(day));
    return { players: num(m.players), judged: num(m.judged), caught: num(m.caught) };
  };

  const recapFor = async (day: string, name: string, profile: Record<string, string>): Promise<Recap | null> => {
    const prev = profile.lastDay && profile.lastDay !== day ? profile.lastDay : profile.prevDay;
    if (!prev || prev === day) return null;
    const u = await kv.hGetAll(K.player(prev, name));
    if (!u.clue || !u.cid || u.pick === undefined) return null;
    const role: Role = u.role === 'bluffer' ? 'bluffer' : 'insider';
    const st = await getStats(prev, u.cid);
    return {
      day: prev,
      num: dayNumber(prev),
      word: secretForDay(prev).word,
      role,
      clue: u.clue,
      shown: st.shown,
      accused: st.accused,
      total: Math.max(0, num(u.base) + clueScore(role, st)),
    };
  };

  const buildState = async (day: string, name: string | null): Promise<ClueState> => {
    const sec = secretForDay(day);
    const role = roleFor(day, name);
    const base = {
      day,
      num: dayNumber(day),
      user: name,
      role,
      category: sec.category,
      today: await todayMeta(day),
      nextInMs: msToNextDay(svc.now()),
    };
    if (!name) {
      // Logged-out visitors play as insiders; the client holds their progress.
      return { ...base, word: sec.word, phase: 'clue', overheard: [], myClue: null, lineup: null, result: null, me: { streak: 0, best: 0, plays: 0 }, recap: null };
    }

    const key = K.player(day, name);
    let u = await kv.hGetAll(key);
    const profile = await kv.hGetAll(K.user(name));
    const phase: Phase = !u.clue ? 'clue' : role === 'bluffer' && u.guess === undefined ? 'guess' : u.pick === undefined ? 'lineup' : 'done';

    let overheard: string[] = [];
    if (role === 'bluffer') {
      if (u.ov === undefined) {
        const heard = await pickOverheard(day, sec, name);
        const ov = JSON.stringify(heard.map((c) => ({ id: c.id, text: c.text })));
        await kv.hSet(key, { ov, role });
        await Promise.all(heard.map((c) => kv.hIncrBy(K.stats(day), `${c.id}:o`, 1)));
        u = { ...u, ov };
      }
      overheard = parseLineup(u.ov).map((c) => c.text);
    }

    let lineup: LineupClue[] | null = null;
    if (phase === 'lineup') {
      lineup = parseLineup(u.line);
      if (lineup.length !== LINEUP_SIZE) {
        lineup = await buildLineup(day, sec, name, [u.clue ?? '', ...overheard]);
        await kv.hSet(key, { line: JSON.stringify(lineup) });
      }
    }

    const played = phase === 'done' ? playedFrom(u) : null;
    const result = played ? await buildResult(day, sec, name, played, { commented: u.com === '1', suggested: u.sug === '1' }) : null;

    return {
      ...base,
      // The secret stays on the server until a bluffer has accused someone.
      word: role === 'insider' || phase === 'done' ? sec.word : null,
      phase,
      overheard,
      myClue: u.clue ?? null,
      lineup,
      result,
      me: { streak: num(profile.streak), best: num(profile.best), plays: num(profile.plays) },
      recap: phase === 'clue' ? await recapFor(day, name, profile) : null,
    };
  };

  const fail = (error: string, problem?: ClueProblem): StateReply => (problem ? { ok: false, error, problem } : { ok: false, error });

  const readBody = async (req: { json: () => Promise<unknown> }): Promise<Record<string, unknown>> => {
    try {
      const v = await req.json();
      return isRecord(v) ? v : {};
    } catch {
      return {};
    }
  };

  // ---- routes -----------------------------------------------------------------------
  r.get('/state', async (c) => {
    const user = await svc.user();
    return c.json<StateReply>({ ok: true, state: await buildState(currentDay(), user.name) });
  });

  /** Alias kept for clarity: the line-up only exists once you have written your clue. */
  r.get('/lineup', async (c) => {
    const state = await buildState(currentDay(), (await svc.user()).name);
    if (state.phase !== 'lineup' || !state.lineup) return c.json({ ok: false, error: 'Write your clue first.' }, 409);
    return c.json({ ok: true, lineup: state.lineup });
  });

  r.get('/results', async (c) => {
    const state = await buildState(currentDay(), (await svc.user()).name);
    if (!state.result) return c.json({ ok: false, error: 'Make your accusation first.' }, 409);
    return c.json({ ok: true, result: state.result });
  });

  r.get('/teaser', async (c) => {
    const day = currentDay();
    const t: Teaser = { num: dayNumber(day), category: secretForDay(day).category, players: (await todayMeta(day)).players };
    return c.json(t);
  });

  r.post('/clue', async (c) => {
    const day = currentDay();
    const sec = secretForDay(day);
    const { name } = await svc.user();
    const role = roleFor(day, name);
    const body = await readBody(c.req);
    const text = typeof body.text === 'string' ? norm(body.text) : '';

    const problem = checkFormat(text);
    if (problem) return c.json(fail('That clue is not allowed.', problem));
    // Only insiders are checked against the word. Checking a bluffer's clue would leak it.
    if (role === 'insider' && tooCloseToWord(text, sec.word)) return c.json(fail('That clue is not allowed.', 'tooclose'));

    if (!name) {
      const state = await buildState(day, null);
      const lineup = await buildLineup(day, sec, null, [text]);
      return c.json<StateReply>({ ok: true, state: { ...state, phase: 'lineup', myClue: text, lineup } });
    }

    const key = K.player(day, name);
    let u = await kv.hGetAll(key);
    if (u.clue) return c.json<StateReply>({ ok: true, state: await buildState(day, name) }); // already written: no second go
    if (role === 'bluffer') {
      if (u.ov === undefined) {
        await buildState(day, name); // deals the overheard clues
        u = await kv.hGetAll(key);
      }
      if (parseLineup(u.ov).some((o) => sameClue(o.text, text))) return c.json(fail('That clue is not allowed.', 'copied'));
    }

    const id = `p${await kv.incrBy(K.seq(day), 1)}`;
    await kv.hSet(K.clues(day), { [id]: JSON.stringify({ t: text, r: role === 'insider' ? 'i' : 'b', a: name }) });
    await kv.hSet(key, { clue: text, cid: id, role });
    await kv.zAdd(K.pool(day, role), { member: id, score: 0 });
    await kv.hIncrBy(K.meta(day), 'players', 1);
    return c.json<StateReply>({ ok: true, state: await buildState(day, name) });
  });

  r.post('/guess', async (c) => {
    const day = currentDay();
    const sec = secretForDay(day);
    const { name } = await svc.user();
    if (!name || roleFor(day, name) !== 'bluffer') return c.json(fail('Only bluffers guess the word.'), 403);
    const key = K.player(day, name);
    const u = await kv.hGetAll(key);
    if (!u.clue) return c.json(fail('Write your bluff first.'), 409);
    if (u.guess !== undefined) return c.json<StateReply>({ ok: true, state: await buildState(day, name) });

    const body = await readBody(c.req);
    const raw = typeof body.text === 'string' ? body.text.trim().slice(0, GUESS_MAX + 8) : '';
    if (raw && (!/^[a-zA-Z ]+$/.test(raw) || raw.length > GUESS_MAX)) return c.json(fail('Letters only, please.', 'letters'));
    const guess = raw.toLowerCase().replace(/\s+/g, ' ');
    const gok = guess !== '' && guessMatches(guess, sec.word, sec.aliases);
    await kv.hSet(key, { guess, gok: gok ? '1' : '0' });
    if (gok) {
      // Whoever they overheard gave too much away.
      for (const o of parseLineup(u.ov)) {
        await kv.hIncrBy(K.stats(day), `${o.id}:l`, 1);
        const rec = await getRec(day, sec, o.id);
        if (rec?.author) await rescore(day, rec.author);
      }
    }
    return c.json<StateReply>({ ok: true, state: await buildState(day, name) });
  });

  r.post('/accuse', async (c) => {
    const day = currentDay();
    const sec = secretForDay(day);
    const { name } = await svc.user();
    const body = await readBody(c.req);
    const pick = typeof body.id === 'string' ? body.id : '';

    if (!name) {
      // Logged-out: nothing is stored, so the client sends its line-up back and we check it.
      const ids = Array.isArray(body.ids) ? body.ids.filter((x): x is string => typeof x === 'string') : [];
      const clue = typeof body.clue === 'string' ? norm(body.clue) : '';
      if (checkFormat(clue) || tooCloseToWord(clue, sec.word)) return c.json(fail('Write a clue first.'), 400);
      if (ids.length !== LINEUP_SIZE || new Set(ids).size !== LINEUP_SIZE || !ids.includes(pick)) return c.json(fail('That is not a line-up.'), 400);
      const recs = await Promise.all(ids.map((id) => getRec(day, sec, id)));
      if (recs.some((x) => x === null) || recs.filter((x) => x?.role === 'bluffer').length !== 1) return c.json(fail('That is not a line-up.'), 400);
      const state = await buildState(day, null);
      const result = await buildResult(day, sec, null, { role: 'insider', clue, cid: null, lineupIds: ids, pick, guess: null, gok: false }, { commented: false, suggested: false });
      return c.json<StateReply>({ ok: true, state: { ...state, phase: 'done', myClue: clue, result } });
    }

    const key = K.player(day, name);
    const u = await kv.hGetAll(key);
    const role = roleFor(day, name);
    if (!u.clue || !u.cid) return c.json(fail('Write your clue first.'), 409);
    if (role === 'bluffer' && u.guess === undefined) return c.json(fail('Guess the word first.'), 409);
    if (u.pick !== undefined) return c.json<StateReply>({ ok: true, state: await buildState(day, name) }); // one accusation each
    const lineup = parseLineup(u.line);
    if (lineup.length !== LINEUP_SIZE || !lineup.some((x) => x.id === pick)) return c.json(fail('Pick one of the five clues.'), 400);

    const recs = (await Promise.all(lineup.map((x) => getRec(day, sec, x.id)))).filter((x): x is ClueRec => x !== null);
    const bluff = recs.find((x) => x.role === 'bluffer');
    const picked = recs.find((x) => x.id === pick);
    const caught = !!bluff && bluff.id === pick;
    const base = (caught ? PTS.spot : 0) + (u.gok === '1' ? PTS.word : 0);
    await kv.hSet(key, { pick, caught: caught ? '1' : '0', base: String(base) });

    // Every clue in the line-up has now been judged once more.
    for (const rec of recs) {
      await kv.hIncrBy(K.stats(day), `${rec.id}:s`, 1);
      if (rec.author) await kv.zIncrBy(K.pool(day, rec.role), rec.id, -1);
    }
    await kv.hIncrBy(K.stats(day), `${pick}:a`, 1);
    if (bluff) await kv.zIncrBy(K.fooled(day), bluff.id, caught ? 0 : 1);
    if (picked && picked.role === 'insider') await kv.zIncrBy(K.sus(day), picked.id, 1);
    await kv.hIncrBy(K.meta(day), 'judged', 1);
    if (caught) await kv.hIncrBy(K.meta(day), 'caught', 1);

    // My own score goes on the board now; the clue part keeps moving as others judge it.
    const total = Math.max(0, base + clueScore(role, await getStats(day, u.cid)));
    await kv.zAdd(K.scores(day), { member: name, score: total });
    await kv.zIncrBy(K.allTime, name, total);
    await kv.hSet(key, { tot: String(total) });

    // And the authors I just judged get re-scored.
    for (const rec of recs) if (rec.author && rec.author !== name) await rescore(day, rec.author);

    // Streak: consecutive daily posts completed.
    const profile = await kv.hGetAll(K.user(name));
    const last = profile.lastDay;
    if (last !== day) {
      const fields: Record<string, string> = { plays: String(num(profile.plays) + 1) };
      if (!last || day > last) {
        const streak = last === addDays(day, -1) ? num(profile.streak) + 1 : 1;
        fields.streak = String(streak);
        fields.best = String(Math.max(streak, num(profile.best)));
        fields.lastDay = day;
        if (last) fields.prevDay = last;
      }
      await kv.hSet(K.user(name), fields);
    }

    return c.json<StateReply>({ ok: true, state: await buildState(day, name) });
  });

  r.post('/report', async (c) => {
    const day = currentDay();
    const sec = secretForDay(day);
    const { name } = await svc.user();
    if (!name) return c.json({ ok: false, error: 'Log in to report a clue.' }, 403);
    const body = await readBody(c.req);
    const id = typeof body.id === 'string' ? body.id : '';
    const u = await kv.hGetAll(K.player(day, name));
    // You can only report a clue you were shown, after the reveal, and never a house clue.
    if (u.pick === undefined || !parseLineup(u.line).some((x) => x.id === id)) return c.json({ ok: false, error: 'You can only report a clue from your line-up.' }, 400);
    const rec = await getRec(day, sec, id);
    if (!rec || !rec.author || rec.author === name) return c.json({ ok: false, error: 'That clue cannot be reported.' }, 400);
    await kv.hSet(K.reports(day, id), { [name]: '1' });
    const count = await kv.hLen(K.reports(day, id));
    const hidden = count >= REPORTS_TO_HIDE;
    if (hidden) {
      await kv.hSet(K.hidden(day), { [id]: '1' });
      await kv.zAdd(K.pool(day, rec.role), { member: id, score: HIDDEN_SCORE }); // sinks out of every future line-up
    }
    return c.json({ ok: true, hidden, reports: count });
  });

  const commentText = (state: ClueState, res: Result): string => {
    const spoil = (t: string) => `>!${t.toUpperCase()}!<`;
    const bits: string[] = [`Odd Clue Out #${state.num}.`];
    bits.push(state.role === 'bluffer' ? `I never saw the word and bluffed with ${spoil(res.myClue.text)}.` : `I knew the word and wrote ${spoil(res.myClue.text)}.`);
    bits.push(res.caught ? `Caught the bluffer hiding behind ${spoil(res.bluffText)}.` : `Accused poor honest ${spoil(res.pickText)}. The real bluff was ${spoil(res.bluffText)}.`);
    if (res.guess) bits.push(res.guess.ok ? 'Named the word anyway.' : 'Did not work out the word.');
    bits.push(`${res.total} pts${state.me.streak > 1 ? `, ${state.me.streak}-day streak` : ''}.`);
    return bits.join(' ');
  };

  r.get('/comment', async (c) => {
    const state = await buildState(currentDay(), (await svc.user()).name);
    if (!state.result) return c.json({ ok: false, error: 'Finish the round first.' }, 409);
    return c.json({ ok: true, text: commentText(state, state.result) });
  });

  /** Only ever called from the player's own clearly labelled button. Posted as the player. */
  r.post('/comment', async (c) => {
    const day = currentDay();
    const { name } = await svc.user();
    if (!name) return c.json({ ok: false, error: 'Log in to comment.' }, 403);
    const state = await buildState(day, name);
    if (!state.result) return c.json({ ok: false, error: 'Finish the round first.' }, 409);
    if (state.result.commented) return c.json({ ok: false, error: 'You already commented today.' }, 409);
    try {
      const done = await svc.commentAsUser(commentText(state, state.result));
      if (!done) return c.json({ ok: false, error: 'Could not post the comment.' }, 500);
    } catch (e) {
      console.error('clue comment failed', e);
      return c.json({ ok: false, error: 'Could not post the comment.' }, 500);
    }
    await kv.hSet(K.player(day, name), { com: '1' });
    return c.json({ ok: true });
  });

  /** Players pitch a future word. Held for the house to review; never used automatically. */
  r.post('/suggest', async (c) => {
    const day = currentDay();
    const { name } = await svc.user();
    if (!name) return c.json({ ok: false, error: 'Log in to pitch a word.' }, 403);
    const body = await readBody(c.req);
    const word = typeof body.word === 'string' ? lettersOf(body.word) : '';
    const category = typeof body.category === 'string' ? body.category : '';
    if (word.length < 3 || word.length > 14 || checkFormat(word)) return c.json({ ok: false, error: 'One real word, 3 to 14 letters.' }, 400);
    if (!CATEGORIES.includes(category)) return c.json({ ok: false, error: 'Pick a category.' }, 400);
    const u = await kv.hGetAll(K.player(day, name));
    if (u.pick === undefined) return c.json({ ok: false, error: 'Finish the round first.' }, 409);
    await kv.hSet(K.suggestions, { [`${day}:${name}`]: JSON.stringify({ word, category }) });
    await kv.hSet(K.player(day, name), { sug: '1' });
    return c.json({ ok: true });
  });

  r.onError((e, c) => {
    console.error('clue route failed', e);
    return c.json({ ok: false, error: 'Something went wrong. Try again.' }, 500);
  });

  return r;
};
