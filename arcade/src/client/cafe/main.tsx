import './cafe.css';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { EPOCH, addDays, dayNumber, msToNextDay } from '../../shared/core';
import { ROLES, type BoardCatId, type BoardResponse, type CommentResponse, type Crowd, type GuestResponse, type Result, type SolveResponse, type StateResponse, type Streak } from '../../shared/cafe/api';
import { ACCS, NAME_MAX, TINTS, TRAIT_TEXT, cleanGuestName } from '../../shared/cafe/cast';
import { DIFFICULTY_LABEL, generatePuzzle, planFor } from '../../shared/cafe/generate';
import { LESSONS } from '../../shared/cafe/lessons';
import { RATING, applyMove, formatTime, hintMove, newPlay, starsFor, type Play } from '../../shared/cafe/play';
import { SPECIES, type Cameo, type Look, type Puzzle, type Species, type Trait } from '../../shared/cafe/types';
import { evaluate, wishText } from '../../shared/cafe/wishes';
import { api, onReddit, postData, toast, username } from '../lib/platform';
import { isMuted, setMuted, sfx, unlockAudio } from './audio';
import { UI, tokenSvg, wishTile } from './icons';
import type { Assets, Stage } from './stage';
import { REVIEW, SkinSwitch, WinScreen, useSkin, type WinData } from './skins';
import './card.css';
import { cardBody } from './cardart';

const day = postData.day;
/** The same seating game runs as Cafe Chaos or as Lunch Bunch, with separate saves. */
const LUNCH = postData.game === 'lunch';
const API = LUNCH ? '/api/lunch' : '/api/cafe';
const BRAND = LUNCH ? { a: 'Lunch', b: 'Bunch', meal: 'lunch' } : { a: 'Cafe', b: 'Chaos', meal: 'cafe' };
// First-time lessons are remembered on this device.
const LESSON_KEY = 'lunchbunch:lessons:v1';
const lessonsDone = (): boolean => {
  try {
    return localStorage.getItem(LESSON_KEY) === '1';
  } catch {
    return false;
  }
};
const markLessonsDone = (): void => {
  try {
    localStorage.setItem(LESSON_KEY, '1');
  } catch {
    /* private mode: they will see the lessons again, which is fine */
  }
};
// "More lunches": a ladder of levels from 5 to 9 guests, remembered on this device.
const LEVEL_KEY = 'lunchbunch:level';
const LADDER = [5, 6, 7, 8, 9];
const levelNow = (): number => {
  try {
    return Math.max(1, Number(localStorage.getItem(LEVEL_KEY) ?? 1) || 1);
  } catch {
    return 1;
  }
};
const saveLevel = (n: number): void => {
  try {
    localStorage.setItem(LEVEL_KEY, String(n));
  } catch {
    /* fine */
  }
};
// Lunch Bunch opens on the same picture as its feed card (same room, same words), so tapping Play
// has no visual jump; the live 3D room fades in when it is ready.
const BOOT = LUNCH ? generatePuzzle(day, []) : null;
/** Local testing only: ?holdboot keeps the loading screen up so it can be looked at. */
const HOLD_BOOT = !onReddit && new URLSearchParams(location.search).has('holdboot');
const PLACE: Record<string, string> = { cafe: 'at the cafe', tram: 'on the tram', picnic: 'in the park', cinema: 'at the movies' };
const Svg = ({ html, className }: { html: string; className?: string }) => <span className={className} dangerouslySetInnerHTML={{ __html: html }} />;

const emptyCrowd: Crowd = { started: 0, solved: 0, flawless: 0, avgMoves: 0, grumbles: [], beat: null };

type Finish = { result: Result; crowd: Crowd; streak: Streak; recorded: boolean };

const Confetti = () => {
  const bits = useMemo(
    () =>
      Array.from({ length: 46 }, (_, i) => ({
        left: (i * 37) % 100,
        delay: ((i * 13) % 20) / 25,
        dur: 1.6 + ((i * 7) % 10) / 8,
        color: ['#e8553f', '#f2b134', '#5aa469', '#4f63a8', '#f4a9bb', '#9eccfa'][i % 6]!,
        shape: i % 3,
        rot: (i * 53) % 360,
      })),
    []
  );
  return (
    <div className="cc-confetti" aria-hidden="true">
      {bits.map((b, i) => (
        <i key={i} data-shape={b.shape} style={{ left: `${b.left}%`, background: b.color, animationDelay: `${b.delay}s`, animationDuration: `${b.dur}s`, rotate: `${b.rot}deg` }} />
      ))}
    </div>
  );
};

const ROLE_ICON: Record<BoardCatId, string> = { time: UI.clock, moves: UI.starFlat, first: UI.sun, streak: UI.flameFlat };

const Stars = ({ n, sing }: { n: number; sing?: boolean }) => {
  // On the result card each star lands with its own rising note.
  useEffect(() => {
    if (!sing) return;
    const ids = Array.from({ length: n }, (_, i) => window.setTimeout(() => sfx.happy(i), 180 + i * 260));
    return () => ids.forEach((id) => window.clearTimeout(id));
  }, [n, sing]);
  return (
    <div className="cc-stars" aria-label={`${n} of 3 stars`}>
      {[1, 2, 3].map((i) => (
        <Svg key={i} html={UI.star} className={i <= n ? 'on' : 'off'} />
      ))}
    </div>
  );
};

// ---------------------------------------------------------------------------------------------
// Make-a-guest sheet

const TRAIT_GROUPS: { label: string; traits: Trait[] }[] = [
  { label: 'Seat', traits: ['prime', 'fuss'] },
  { label: 'Space', traits: ['alone', 'company'] },
  { label: 'Loves', traits: ['love-mochi', 'love-onigiri', 'love-tofu'] },
  { label: 'Avoids', traits: ['no-mochi', 'no-onigiri', 'no-tofu'] },
];
const TRAIT_SHORT: Record<Trait, string> = {
  prime: 'Best spot',
  fuss: 'No fuss',
  alone: 'Elbow room',
  company: 'Company',
  'love-mochi': 'mochi',
  'love-onigiri': 'onigiri',
  'love-tofu': 'tofu',
  'no-mochi': 'mochi',
  'no-onigiri': 'onigiri',
  'no-tofu': 'tofu',
};

const Creator = ({ stage, initial, onClose, onSaved }: { stage: Stage | null; initial: Cameo | null; onClose: () => void; onSaved: (g: Cameo, arrives: string) => void }) => {
  const [look, setLook] = useState<Look>(initial ?? { species: 'mochi', tint: 1, acc: 2 });
  const [name, setName] = useState(initial?.name ?? '');
  const [trait, setTrait] = useState<Trait>(initial?.trait ?? 'alone');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    stage?.showCreator(look);
  }, [stage, look]);
  useEffect(() => () => stage?.showCreator(null), [stage]);
  const change = (patch: Partial<Look>) => {
    sfx.pop();
    setLook((l) => ({ ...l, ...patch }));
  };
  const save = async () => {
    const clean = cleanGuestName(name);
    if (!clean) return setError(`Give them a friendly name: 2 to ${NAME_MAX} letters.`);
    setBusy(true);
    setError('');
    try {
      const res = await fetch(`${API}/guest`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...look, name: clean, trait }) });
      const body = (await res.json()) as GuestResponse;
      if (!body.ok) setError(body.error);
      else onSaved(body.guest, body.arrives);
    } catch {
      setError(`Could not reach the ${BRAND.meal}. Try again.`);
    }
    setBusy(false);
  };
  return (
    <div className="cc-sheet cc-creator">
      <button className="cc-x" type="button" onClick={onClose} aria-label="Close">
        ×
      </button>
      <h2>Send a guest</h2>
      <p className="cc-sub">Your guest joins the queue in tomorrow’s puzzle, with your name on them.</p>
      <div className="cc-row">
        {SPECIES.map((s: Species) => (
          <button key={s} type="button" className={`cc-chip cc-shape ${look.species === s ? 'on' : ''}`} onClick={() => change({ species: s })} aria-label={s}>
            <Svg html={tokenSvg({ ...look, species: s })} />
          </button>
        ))}
      </div>
      <div className="cc-row cc-wrap cc-swatches">
        {TINTS.map((t, i) => (
          <button key={t.hex} type="button" className={`cc-swatch ${look.tint === i ? 'on' : ''}`} style={{ background: t.hex }} onClick={() => change({ tint: i })} aria-label={t.name} />
        ))}
      </div>
      <div className="cc-row cc-wrap">
        {ACCS.map((a, i) => (
          <button key={a.label} type="button" className={`cc-chip ${look.acc === i ? 'on' : ''}`} onClick={() => change({ acc: i })}>
            {a.label}
          </button>
        ))}
      </div>
      <input className="cc-input" value={name} maxLength={NAME_MAX} placeholder="Name (2–10 letters)" onChange={(e) => setName(e.target.value)} aria-label="Guest name" />
      <div className="cc-traits">
        {TRAIT_GROUPS.map((grp) => (
          <div className="cc-row" key={grp.label}>
            <span className="cc-lab">{grp.label}</span>
            {grp.traits.map((t) => (
              <button key={t} type="button" className={`cc-chip ${trait === t ? 'on' : ''}`} onClick={() => (sfx.tap(), setTrait(t))}>
                {TRAIT_SHORT[t]}
              </button>
            ))}
          </div>
        ))}
      </div>
      <p className="cc-wishline">
        “{cleanGuestName(name) ?? 'Your guest'} {TRAIT_TEXT[trait].replace(/^(Always|Avoids|Needs|Hates|Must|Never)/, (m) => m.toLowerCase())}.”
      </p>
      {error && <p className="cc-error">{error}</p>}
      <button className="cc-btn cc-primary" type="button" disabled={busy} onClick={() => void save()}>
        {busy ? 'Sending…' : `Send them to tomorrow’s ${BRAND.meal}`}
      </button>
    </div>
  );
};

// ---------------------------------------------------------------------------------------------

const App = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const hudRef = useRef<HTMLDivElement>(null);
  const dockRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<Stage | null>(null);
  const playRef = useRef<Play | null>(null);
  const startRef = useRef(0);
  const [stage, setStage] = useState<Stage | null>(null);
  const [puzzle, setPuzzle] = useState<Puzzle | null>(null);
  const [failed, setFailed] = useState('');
  const [bootGone, setBootGone] = useState(!LUNCH);
  const [, bump] = useState(0);
  const [focus, setFocus] = useState<number | null>(null);
  const [finish, setFinish] = useState<Finish | null>(null);
  const [won, setWon] = useState(false);
  const [sheet, setSheet] = useState<'none' | 'result' | 'help' | 'creator' | 'start' | 'lesson-done' | 'board'>('none');
  const [board, setBoard] = useState<BoardResponse | null>(null);
  const boardBack = useRef<'start' | 'result'>('start');
  const [muted, setMutedState] = useState(isMuted());
  const [touched, setTouched] = useState(false);
  const [hand, setHand] = useState<{ x0: number; y0: number; x1: number; y1: number } | null>(null);
  const [myGuest, setMyGuest] = useState<Cameo | null>(null);
  const [sentNote, setSentNote] = useState('');
  const [commentOpen, setCommentOpen] = useState(false);
  const [note, setNote] = useState('');
  const [commented, setCommented] = useState(false);
  const [userName, setUserName] = useState<string | null>(username);
  // 'daily' is today's scored puzzle; 'replay' is today's again just for fun; 'bonus' is an endless unranked table.
  const [mode, setMode] = useState<'daily' | 'replay' | 'bonus' | 'lesson'>('daily');
  const modeRef = useRef<'daily' | 'replay' | 'bonus' | 'lesson'>('daily');
  const [lesson, setLesson] = useState(0);
  const [streakNow, setStreakNow] = useState(0);
  const [, tick] = useState(0);
  const modRef = useRef<typeof import('./stage') | null>(null);
  const assetsRef = useRef<Assets | null>(null);
  const cameosRef = useRef<Cameo[]>([]);
  const dailyRef = useRef<{ puzzle: Puzzle; finish: Finish | null } | null>(null);
  const [bonusCount, setBonusCount] = useState(0);
  const [skin, setSkin] = useSkin();

  const play = playRef.current;
  const ev = useMemo(() => (puzzle && play ? evaluate(puzzle, play.seatOf) : null), [puzzle, play, play?.log.length, finish]);

  // Boot: state from the server, the 3D engine and the models, all at once.
  useEffect(() => {
    let dead = false;
    let made: Stage | null = null;
    if (HOLD_BOOT) return;
    void (async () => {
      try {
        const [state, mod] = await Promise.all([
          api<StateResponse>(`${API}/state`).catch((): StateResponse => ({ user: username, day, cameos: [], result: null, streak: { current: 0, best: 0, total: 0 }, crowd: emptyCrowd, myGuest: null })),
          import('./stage'),
        ]);
        const assets = await mod.loadAssets();
        if (dead) return;
        modRef.current = mod;
        assetsRef.current = assets;
        cameosRef.current = state.cameos;
        const p = generatePuzzle(day, state.cameos);
        setUserName(state.user);
        setMyGuest(state.myGuest);
        const done = state.result && state.result.seatOf.length === p.guests.length ? state.result : null;
        const fin: Finish | null = done ? { result: done, crowd: state.crowd, streak: state.streak, recorded: true } : null;
        dailyRef.current = { puzzle: p, finish: fin };
        made = mountRound(p, fin);
        setStreakNow(state.streak.current);
        if (done) setCommented(!!done.commented);
        else if (!lessonsDone()) startLesson(0);
        else setSheet('start');
        const mine = p.guests.find((g) => g.by && g.by === state.user);
        if (mine) window.setTimeout(() => toast(`Your guest ${mine.name} is in today’s queue!`), 800);
      } catch (e) {
        console.error(e);
        if (!dead) setFailed(`The ${BRAND.meal} could not open. Please reload the post.`);
      }
    })();
    return () => {
      dead = true;
      made?.dispose();
      stageRef.current?.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Builds the 3D room for a puzzle. With a finished result, shows it solved with the result card. */
  const mountRound = (p: Puzzle, fin: Finish | null, pre?: number[]): Stage => {
    const mod = modRef.current!;
    stageRef.current?.dispose();
    const pl = newPlay(p);
    playRef.current = pl;
    startRef.current = 0;
    const st = new mod.Stage(canvasRef.current!, overlayRef.current!, p, assetsRef.current!, {
      onPlace: (g, s) => move(g, s),
      onUnseat: (g) => move(g, -1),
      onSelect: (g) => {
        st.select(g);
        if (g !== null) setFocus(g);
      },
      onTouch: () => {
        unlockAudio();
        setTouched(true);
      },
    });
    stageRef.current = st;
    setFocus(null);
    if (fin) {
      pl.seatOf = fin.result.seatOf.slice();
      pl.moves = fin.result.moves;
      pl.solved = true;
      st.sync(pl.seatOf, evaluate(p, pl.seatOf), { instant: true });
      st.showFinished();
      setFinish(fin);
      setWon(true);
      setSheet('result');
    } else {
      if (pre) {
        pl.seatOf = pre.slice();
        st.sync(pl.seatOf, evaluate(p, pl.seatOf), { instant: true });
      }
      setFinish(null);
      setWon(false);
      setSheet('none');
    }
    setPuzzle(p);
    setStage(st);
    // Local test hook: lets a script find guests and seats on screen. Not present on Reddit.
    if (!onReddit) Object.assign(window, { __cafe: { puzzle: p, play: pl, stage: st, evaluate } });
    return st;
  };

  const setRoundMode = (m: 'daily' | 'replay' | 'bonus' | 'lesson') => {
    modeRef.current = m;
    setMode(m);
  };

  /** A first-time lesson: a tiny scene that teaches one idea by playing it. */
  const startLesson = (i: number) => {
    const l = LESSONS[i];
    if (!l) return;
    setRoundMode('lesson');
    setLesson(i);
    setTouched(false);
    mountRound(l.puzzle, null, l.pre);
  };

  /** Lessons done: on to today's lunch. */
  const finishLessons = () => {
    markLessonsDone();
    const d = dailyRef.current;
    if (!d) return;
    sfx.pop();
    setRoundMode('daily');
    mountRound(d.puzzle, d.finish);
    setTouched(false);
  };

  /** Today's puzzle again from scratch. Only the first finish counts, so nothing is sent to the server. */
  const replayToday = () => {
    const d = dailyRef.current;
    if (!d) return;
    sfx.pop();
    setRoundMode('replay');
    setTouched(true);
    mountRound(d.puzzle, null);
  };

  /** A fresh, unranked puzzle. Built from a date before the game began, so it never gives away a future daily. */
  const bonusTable = () => {
    sfx.pop();
    // A past date (never a future daily) whose puzzle has this level's number of guests.
    const want = LADDER[Math.min(LADDER.length - 1, levelNow() - 1)]!;
    let date = addDays(EPOCH, -1 - Math.floor(Math.random() * 3650));
    for (let i = 0; i < 60 && planFor(date).guests !== want; i++) date = addDays(EPOCH, -1 - Math.floor(Math.random() * 3650));
    const p = generatePuzzle(date, cameosRef.current);
    setRoundMode('bonus');
    setBonusCount((n) => n + 1);
    setTouched(true);
    mountRound(p, null);
  };

  /** Today's leaderboard: each role's top three, and where you are if you're further down. */
  const openBoard = (from: 'start' | 'result') => {
    sfx.pop();
    boardBack.current = from;
    setBoard(null);
    setSheet('board');
    api<BoardResponse>(`${API}/board`)
      .then(setBoard)
      .catch(() => setBoard({ day, players: 0, cats: [], milestones: [] }));
  };

  /** Back to today's finished room and the real result card. */
  const backToToday = () => {
    const d = dailyRef.current;
    if (!d) return;
    sfx.pop();
    setRoundMode('daily');
    mountRound(d.puzzle, d.finish);
  };

  const move = useCallback((g: number, s: number, hint = false) => {
    const st = stageRef.current;
    const pl = playRef.current;
    const p = st ? puzzleRef.current : null;
    if (!st || !pl || !p || pl.solved) return;
    if (!startRef.current) startRef.current = performance.now();
    if (!applyMove(p, pl, hint ? [g, s, 1] : [g, s])) {
      st.sync(pl.seatOf, evaluate(p, pl.seatOf), {});
      return;
    }
    st.sync(pl.seatOf, evaluate(p, pl.seatOf), { mover: g });
    st.select(null);
    setFocus(g);
    bump((n) => n + 1);
    if (pl.solved) void win(p, pl);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const puzzleRef = useRef<Puzzle | null>(null);
  puzzleRef.current = puzzle;

  const win = async (p: Puzzle, pl: Play) => {
    const seconds = Math.max(1, Math.round(((pausedRef.current || performance.now()) - startRef.current) / 1000));
    setWon(true);
    window.setTimeout(() => {
      stageRef.current?.celebrate();
      sfx.win();
    }, 450);
    const local: Finish = {
      result: { moves: pl.moves, seconds, hints: pl.hints, stars: starsFor(p, pl.moves), seatOf: pl.seatOf.slice(), grumbled: pl.grumbled.map((b, i) => (b ? i : -1)).filter((i) => i >= 0) },
      crowd: { ...emptyCrowd, grumbles: p.guests.map(() => 0) },
      streak: { current: 0, best: 0, total: 0 },
      recorded: false,
    };
    if (modeRef.current === 'lesson') {
      window.setTimeout(() => setSheet('lesson-done'), 1200);
      return;
    }
    if (modeRef.current === 'bonus') saveLevel(levelNow() + 1);
    if (modeRef.current !== 'daily') {
      setFinish(local);
      window.setTimeout(() => setSheet('result'), 2300);
      return;
    }
    let fin = local;
    try {
      const res = await fetch(`${API}/solve`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ log: pl.log, seconds }) });
      const body = (await res.json()) as SolveResponse;
      if (body.ok) fin = { result: body.result, crowd: body.crowd, streak: body.streak, recorded: body.recorded };
      else console.error('solve rejected', body.error);
    } catch (e) {
      console.error(e);
    }
    setFinish(fin);
    if (dailyRef.current) dailyRef.current.finish = fin;
    window.setTimeout(() => setSheet('result'), 2300);
  };

  // The quiet timer in the header ticks once a second while a round is being played.
  useEffect(() => {
    if (won || mode === 'lesson') return;
    const id = window.setInterval(() => startRef.current && tick((n) => n + 1), 1000);
    return () => window.clearInterval(id);
  }, [won, mode]);
  // Reading the rules, the leaderboard or making a guest mid-round does not cost time.
  const pausedRef = useRef(0);
  useEffect(() => {
    const covering = sheet === 'help' || sheet === 'board' || sheet === 'creator';
    if (covering && startRef.current && !won && !pausedRef.current) pausedRef.current = performance.now();
    if (!covering && pausedRef.current) {
      if (startRef.current) startRef.current += performance.now() - pausedRef.current;
      pausedRef.current = 0;
    }
  }, [sheet, won]);
  const elapsed = startRef.current ? Math.max(0, Math.round(((pausedRef.current || performance.now()) - startRef.current) / 1000)) : 0;

  // Keep the diorama clear of the bars above and below it.
  useEffect(() => {
    if (!stage || sheet === 'lesson-done') return;
    const measure = () => {
      const top = (hudRef.current?.offsetHeight ?? 56) + 6;
      const bottom = (dockRef.current?.offsetHeight ?? 120) + 4;
      stage.setInsets(top, bottom);
    };
    // Measure once per sheet (play, help, result...). The guest ticket has a fixed height, so the
    // room never jumps while you play.
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [stage, sheet]);

  // First-time hint: a hand drags the first guest to a seat. Gone on the first touch.
  useEffect(() => {
    if (!stage || !puzzle || touched || won || sheet !== 'none' || mode !== 'lesson' || lesson !== 0) return setHand(null);
    const t = window.setTimeout(() => {
      const seatOf = playRef.current?.seatOf ?? [];
      const g = Math.max(0, puzzle.guests.findIndex((_, i) => seatOf[i] !== puzzle.solution[i] && (seatOf[i] ?? -1) < 0));
      const a = stage.guestScreen(g);
      const b = stage.seatScreen(puzzle.solution[g]!);
      setHand({ x0: a.x, y0: a.y, x1: b.x, y1: b.y });
    }, 700);
    return () => window.clearTimeout(t);
  }, [stage, puzzle, touched, won, sheet, mode, lesson]);


  const postComment = async () => {
    try {
      const res = await fetch(`${API}/comment`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ note }) });
      const body = (await res.json()) as CommentResponse;
      if (body.ok) {
        setCommented(true);
        setCommentOpen(false);
        toast('Posted your result as a comment');
      } else toast(body.error ?? 'Could not post the comment');
    } catch {
      toast('Could not post the comment');
    }
  };

  const dark = puzzle ? puzzle.scene.mood === 'night' : false;
  const n = puzzle?.guests.length ?? 0;
  const happy = ev ? ev.guest.filter((s, g) => s === 'ok' && play!.seatOf[g]! >= 0).length : 0;
  const fg = puzzle && focus !== null ? puzzle.guests[focus] : null;
  const bg = puzzle ? MOOD_BG[puzzle.scene.mood] : MOOD_BG.morning;

  const fussiest = useMemo(() => {
    if (!puzzle || !finish) return null;
    const { grumbles, solved } = finish.crowd;
    let best = -1;
    grumbles.forEach((c, i) => {
      if (c > 0 && (best < 0 || c > grumbles[best]!)) best = i;
    });
    if (best >= 0 && solved > 0) return { guest: puzzle.guests[best]!, share: Math.round((grumbles[best]! / solved) * 100), mine: false };
    const own = finish.result.grumbled[0];
    return own !== undefined ? { guest: puzzle.guests[own]!, share: 0, mine: true } : null;
  }, [puzzle, finish]);

  // A finished bonus level has already moved the ladder on; keep showing the one just played.
  const shownLevel = mode === 'bonus' && won ? levelNow() - 1 : levelNow();

  // Everything a win screen needs, whichever look is on.
  const winData: WinData | null =
    puzzle && finish
      ? {
          kind: mode === 'lesson' ? 'daily' : mode,
          stars: finish.result.stars,
          rating: RATING[finish.result.stars] ?? '',
          place: mode === 'daily' ? `${puzzle.scene.title} · Daily #${dayNumber(day)}` : mode === 'bonus' ? `${puzzle.scene.title} · Level ${levelNow() - 1}` : `${puzzle.scene.title} · replay`,
          moves: finish.result.moves,
          target: n,
          seconds: finish.result.seconds,
          streak: mode === 'daily' && userName && finish.streak.current > 0 ? finish.streak.current : null,
          crowd:
            mode !== 'daily'
              ? null
              : finish.crowd.beat !== null && finish.crowd.beat > 0
                ? `You beat ${finish.crowd.beat}% of today’s ${finish.crowd.solved} players`
                : finish.crowd.solved <= 1
                  ? 'First to seat everyone today!'
                  : `${finish.crowd.solved} players fed the bunch today`,
          fussy: mode === 'daily' && fussiest ? { svg: tokenSvg(fussiest.guest), name: fussiest.guest.name } : null,
          cast: puzzle.guests.slice(0, 9).map((g) => tokenSvg(g)),
          meal: BRAND.meal,
          primary:
            mode !== 'daily'
              ? { label: `Next: Level ${levelNow()}`, sub: `${LADDER[Math.min(LADDER.length - 1, levelNow() - 1)]} guests`, onClick: bonusTable }
              : userName
                ? { label: myGuest ? 'Change your guest' : 'Invite a guest', sub: myGuest ? `${myGuest.name} comes tomorrow` : `to tomorrow’s ${BRAND.meal}`, onClick: () => (sfx.pop(), setSheet('creator')) }
                : { label: `More ${BRAND.meal}es`, sub: 'just for fun', onClick: bonusTable },
          acts:
            mode !== 'daily'
              ? [{ key: 'today', label: 'Today', icon: UI.arrow, onClick: backToToday }]
              : [
                  ...(userName ? [{ key: 'share', label: commented ? 'Shared' : 'Share', icon: UI.share, done: commented, onClick: () => (sfx.tap(), setCommentOpen(!commentOpen)) }] : []),
                  { key: 'board', label: 'Leaderboard', icon: UI.trophy, onClick: () => (sfx.tap(), openBoard('result')) },
                  ...(userName ? [{ key: 'more', label: 'More', icon: UI.plate, onClick: bonusTable }] : []),
                ],
          onReplay: mode === 'daily' ? replayToday : undefined,
          onClose: () => setSheet('none'),
          extra: (
            <>
              {sentNote && <p className="cc-sent">{sentNote}</p>}
              {!userName && mode === 'daily' && <p className="cc-sent">Log in to Reddit to keep a streak and invite your own guest.</p>}
              {commentOpen && !commented && (
                <div className="cc-comment">
                  <input className="cc-input" value={note} maxLength={200} placeholder="Add a tip (optional)" onChange={(e) => setNote(e.target.value)} aria-label="Comment note" />
                  <button className="cc-btn" type="button" onClick={() => void postComment()}>
                    Post
                  </button>
                </div>
              )}
            </>
          ),
        }
      : null;

  const nextIn = (() => {
    const m = Math.floor(msToNextDay() / 60000);
    return `${Math.floor(m / 60)}h ${m % 60}m`;
  })();

  return (
    <div className={`cc-root lk-${skin} ${REVIEW ? 'lk-review' : ''} ${dark ? 'cc-dark' : ''}`} style={{ background: `radial-gradient(120% 90% at 50% 35%, ${bg[0]} 0%, ${bg[1]} 100%)` }}>
      <canvas ref={canvasRef} className="cc-canvas" />
      <div ref={overlayRef} className="cc-overlay" />

      {BOOT && !bootGone && (
        <div
          className={`cc-boot lb lb-${skin} ${puzzle ? 'cc-boot-out' : ''}`}
          onTransitionEnd={() => puzzle && setBootGone(true)}
          dangerouslySetInnerHTML={{
            __html: cardBody(skin, {
              template: BOOT.scene.template,
              title: BOOT.scene.title,
              guests: BOOT.guests.length,
              no: dayNumber(day),
              day,
              foot: `<div class="lb-wait" role="status">${failed ? failed : '<i></i><i></i><i></i><span>Setting the tables</span>'}</div>`,
            }),
          }}
        />
      )}
      {!BOOT && !puzzle && (
        <div className="cc-loading">
          <div className="cc-logo">
            {BRAND.a} <b>{BRAND.b}</b>
          </div>
          <div className="cc-load-row">
            {(['mochi', 'onigiri', 'tofu'] as Species[]).map((s, i) => (
              <Svg key={s} className="cc-load-guest" html={tokenSvg({ species: s, tint: [1, 2, 3][i]!, acc: 0 })} />
            ))}
          </div>
          <p>{failed || 'Setting the tables…'}</p>
        </div>
      )}

      {puzzle && (
        <>
          <div ref={hudRef} className="cc-hud">
            {sheet === 'start' ? (
              <div className="cc-title">
                {LUNCH && (
                  <div className="cc-homelogo lb-logo" aria-label="Lunch Bunch">
                    <span>Lunch</span> <b>Bunch</b>
                  </div>
                )}
              </div>
            ) : (
              <div className={`cc-card-title cc-k-${mode}`}>
                <span className="cc-kind">
                  {mode === 'lesson' ? `Lesson ${lesson + 1} of ${LESSONS.length}` : mode === 'bonus' ? `Level ${shownLevel}` : mode === 'replay' ? `Daily #${dayNumber(day)} · replay` : `Daily #${dayNumber(day)}`}
                </span>
                <strong>{mode === 'lesson' ? 'How to play' : puzzle.scene.title}</strong>
                {mode === 'bonus' && (
                  <span className="cc-pips" aria-label={`Level ${shownLevel}`}>
                    {LADDER.map((g, i) => (
                      <i key={g} data-on={i < Math.min(shownLevel, LADDER.length) ? '1' : '0'} />
                    ))}
                  </span>
                )}
              </div>
            )}
            <div className="cc-hud-right">
              {mode === 'lesson' && lessonsDone() && (
                <button className="cc-pill cc-skip" type="button" onClick={finishLessons}>
                  Skip
                </button>
              )}
              {mode !== 'lesson' && sheet !== 'start' && (
                <div className="cc-pill cc-count" aria-label={`${play?.moves ?? 0} of ${n} moves`}>
                  {startRef.current > 0 && !won && (
                    <span className="cc-seg" title="Time">
                      <Svg html={UI.clock} className="cc-pi" />
                      <b>{formatTime(elapsed)}</b>
                    </span>
                  )}
                  <span className="cc-seg" title="Moves so far. One move per guest gets three stars.">
                    <Svg html={UI.moves} className="cc-pi cc-pi-m" />
                    <b>{play?.moves ?? 0}</b>
                    <span>/{n}</span>
                  </span>
                </div>
              )}
              <button
                className="cc-icon"
                type="button"
                onClick={() => {
                  unlockAudio();
                  setMuted(!muted);
                  setMutedState(!muted);
                }}
                aria-label={muted ? 'Turn sound on' : 'Turn sound off'}
              >
                <Svg html={muted ? UI.mute : UI.sound} />
              </button>
              <button className="cc-icon" type="button" onClick={() => setSheet(sheet === 'help' ? (won ? 'result' : 'none') : 'help')} aria-label="How to play">
                <Svg html={UI.help} />
              </button>
            </div>
          </div>

          {hand && !touched && (
            <div className="cc-hand" style={{ ['--x0' as string]: `${hand.x0}px`, ['--y0' as string]: `${hand.y0}px`, ['--x1' as string]: `${hand.x1}px`, ['--y1' as string]: `${hand.y1}px` }}>
              <Svg html={UI.hand} />
            </div>
          )}
          {won && sheet === 'none' && <Confetti />}
          {sheet === 'result' && finish && winData && <WinScreen key={`${skin}-${mode}`} skin={skin} d={winData} />}
          <SkinSwitch skin={skin} onPick={(k) => (sfx.tap(), setSkin(k))} />
          {won && sheet === 'result' && finish && finish.result.stars === 3 && <Confetti />}

          <div ref={dockRef} className="cc-dock">
            {sheet === 'none' && !won && mode === 'lesson' && (
              <div className="cc-ticket cc-lesson">
                {fg && <Svg className="cc-token" html={tokenSvg(fg)} />}
                <div className={`cc-ticket-body ${fg ? '' : 'cc-intro'}`}>
                  <div className="cc-name">{fg ? fg.name : LESSONS[lesson]?.line}</div>
                  {fg ? (
                    fg.wishes.length ? (
                      fg.wishes.map((w, i) => {
                        const st = play!.seatOf[fg.id]! >= 0 ? ev!.wish[fg.id]![i]! : 'queue';
                        return (
                          <div className="cc-wish" data-s={st} key={i}>
                            <span className="cc-tile" data-s={st} dangerouslySetInnerHTML={{ __html: wishTile(puzzle, w) }} />
                            <span>{wishText(puzzle, w)}</span>
                            <em>{st === 'ok' ? '✓' : st === 'bad' ? '✗' : st === 'wait' ? '…' : ''}</em>
                          </div>
                        );
                      })
                    ) : (
                      <div className="cc-wish">
                        <span>Happy anywhere.</span>
                      </div>
                    )
                  ) : (
                    <div className="cc-wish">
                      <span>Drag a guest. Tap one to read their sign.</span>
                    </div>
                  )}
                </div>
                <div className="cc-lessondots" aria-label={`Lesson ${lesson + 1} of ${LESSONS.length}`}>
                  {LESSONS.map((_, i) => (
                    <i key={i} data-on={i <= lesson ? '1' : '0'} />
                  ))}
                </div>
              </div>
            )}
            {sheet === 'lesson-done' && (
              <div className="cc-sheet cc-lessondone">
                <h2>{lesson + 1 < LESSONS.length ? 'Nice!' : 'You’re ready!'}</h2>
                <p className="cc-sub">{lesson === 0 ? 'Happy guests smile. Grumpy ones frown.' : lesson === 1 ? 'Seated guests can move too.' : `Now seat today’s whole bunch.`}</p>
                <button className="cc-btn cc-primary" type="button" onClick={() => (lesson + 1 < LESSONS.length ? startLesson(lesson + 1) : finishLessons())}>
                  {lesson + 1 < LESSONS.length ? 'Next' : `Play today’s ${BRAND.meal}`}
                </button>
              </div>
            )}
            {sheet === 'start' && (
              <div className="cc-sheet cc-start">
                <span className="cc-start-eyebrow">
                  {LUNCH ? `Daily #${dayNumber(day)} · ${new Date(day + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' })}` : `${BRAND.a} ${BRAND.b} · #${dayNumber(day)}`}
                </span>
                <h2>{puzzle.scene.title}</h2>
                <div className="cc-chips cc-chips-c">
                  <em className="cc-chip-s">{PLACE[puzzle.scene.template]}</em>
                  <em className="cc-chip-s">{n} guests</em>
                  <em className="cc-chip-s">{DIFFICULTY_LABEL[puzzle.difficulty].toLowerCase()}</em>
                  {streakNow > 0 && <em className="cc-chip-s cc-chip-hot">🔥 {streakNow} day streak</em>}
                </div>
                <button className="cc-btn cc-primary cc-big" type="button" onClick={() => (unlockAudio(), sfx.pop(), setTouched(false), setSheet('none'))}>
                  Play
                </button>
                <div className="cc-row">
                  <button className="cc-btn cc-ghost" type="button" onClick={() => startLesson(0)}>
                    How to play
                  </button>
                  <button className="cc-btn cc-ghost" type="button" onClick={bonusTable}>
                    More lunches
                  </button>
                </div>
                <button className="cc-link cc-ilink" type="button" onClick={() => openBoard('start')}>
                  <Svg html={UI.trophy} className="cc-pi" />
                  Today’s leaderboard
                </button>
              </div>
            )}
            {sheet === 'none' && !won && mode !== 'lesson' && (
              <div className="cc-ticket">
                {fg ? (
                  <>
                    <Svg className="cc-token" html={tokenSvg(fg)} />
                    <div className="cc-ticket-body">
                      <div className="cc-name">
                        {fg.name}
                        <span>{fg.by ? `u/${fg.by}’s guest` : fg.bio}</span>
                      </div>
                      {fg.wishes.map((w, i) => {
                        const st = play!.seatOf[fg.id]! >= 0 ? ev!.wish[fg.id]![i]! : 'queue';
                        return (
                          <div className="cc-wish" data-s={st} key={i}>
                            <span className="cc-tile" data-s={st} dangerouslySetInnerHTML={{ __html: wishTile(puzzle, w) }} />
                            <span>{wishText(puzzle, w)}</span>
                            <em>{st === 'ok' ? '✓' : st === 'bad' ? '✗' : st === 'wait' ? '…' : ''}</em>
                          </div>
                        );
                      })}
                    </div>
                  </>
                ) : (
                  <div className="cc-ticket-body cc-intro">
                    <div className="cc-name">Drag a guest to a seat</div>
                    <div className="cc-wish">
                      <span>Their signs show what they want. Make everyone happy!</span>
                    </div>
                  </div>
                )}
                <div className="cc-progress" aria-label={`${happy} of ${n} guests happy`}>
                  {puzzle.guests.map((g) => (
                    <i key={g.id} data-s={play!.seatOf[g.id]! >= 0 ? ev!.guest[g.id] : 'queue'} />
                  ))}
                </div>
              </div>
            )}
            {won && sheet === 'none' && (
              <div className="cc-ticket cc-wonline">
                <div className="cc-ticket-body cc-intro">
                  <div className="cc-name">Everyone’s happy!</div>
                  <div className="cc-wish">
                    <span>{LUNCH ? 'Lunch is served!' : 'Tea is served…'}</span>
                  </div>
                </div>
                {finish && (
                  <button className="cc-btn cc-primary cc-seeres" type="button" onClick={() => (sfx.tap(), setSheet('result'))}>
                    Results
                  </button>
                )}
              </div>
            )}

            {sheet === 'board' && (
              <div className="cc-sheet cc-board">
                <button className="cc-x" type="button" onClick={() => setSheet(boardBack.current)} aria-label="Close">
                  ×
                </button>
                <h2>Today’s staff</h2>
                <p className="cc-sub">{board ? (board.players ? `${board.players} ${board.players === 1 ? 'player has' : 'players have'} seated the whole bunch` : 'Nobody has finished yet. Be the first!') : 'Loading…'}</p>
                {board?.cats.map((cat) => {
                  const role = ROLES[cat.id as BoardCatId];
                  const show = (v: number) => (cat.id === 'time' ? formatTime(v) : cat.id === 'moves' ? `${v} moves` : cat.id === 'streak' ? `${v} ${v === 1 ? 'day' : 'days'}` : '');
                  const top = cat.top.slice(0, 3);
                  const meIn = !!userName && top.some((e) => e.name === userName);
                  return (
                    <div className="cc-role" key={cat.id}>
                      <div className="cc-role-h">
                        <Svg className="cc-roleic" html={ROLE_ICON[cat.id as BoardCatId]} />
                        <b>{role.title}</b>
                        <em>{role.blurb}</em>
                      </div>
                      {top.length === 0 && <p className="cc-role-empty">Up for grabs!</p>}
                      {top.map((e, i) => (
                        <div className={`cc-role-row ${e.name === userName ? 'me' : ''}`} key={e.name}>
                          <i>{i + 1}</i>
                          <span>{e.name === userName ? 'you' : `u/${e.name}`}</span>
                          <em>{show(e.value)}</em>
                        </div>
                      ))}
                      {cat.mine && !meIn && cat.mine.rank > 0 && (
                        <div className="cc-role-row me">
                          <i>{cat.mine.rank}</i>
                          <span>you</span>
                          <em>{show(cat.mine.value)}</em>
                        </div>
                      )}
                    </div>
                  );
                })}
                <p className="cc-next">Winners get their role as flair in tomorrow’s post.</p>
              </div>
            )}
            {sheet === 'help' && (
              <div className="cc-sheet">
                <button className="cc-x" type="button" onClick={() => setSheet(won ? 'result' : 'none')} aria-label="Close">
                  ×
                </button>
                <h2>How to play</h2>
                <button className="cc-btn cc-primary" type="button" onClick={() => startLesson(0)}>
                  Play the 3 quick lessons
                </button>
                <ul className="cc-help">
                  <li>
                    <b>Drag</b> a guest to a seat. Drop them on someone to swap.
                  </li>
                  <li>
                    Their <b>signs</b> show what they want. Tap a guest to read it. <b className="cc-okword">✓</b> happy, <b className="cc-badword">✗</b> grumpy.
                  </li>
                  <li>
                    <span className="cc-tile" dangerouslySetInnerHTML={{ __html: wishTile(puzzle, { t: 'next', g: 0 }) }} /> next to them ·{' '}
                    <span className="cc-tile" dangerouslySetInnerHTML={{ __html: wishTile(puzzle, { t: 'apart', g: 0 }) }} /> not next to them ·{' '}
                    <span className="cc-tile" dangerouslySetInnerHTML={{ __html: wishTile(puzzle, { t: 'alone' }) }} /> nobody beside me ·{' '}
                    <span className="cc-tile" dangerouslySetInnerHTML={{ __html: wishTile(puzzle, { t: 'notag', tag: puzzle.scene.tags[0]! }) }} /> not that spot
                  </li>
                  <li>
                    Make <b>everyone</b> happy! One move per guest gets ★★★.
                  </li>
                </ul>
              </div>
            )}

            {sheet === 'creator' && (
              <Creator
                stage={stage}
                initial={myGuest}
                onClose={() => setSheet('result')}
                onSaved={(g, arrives) => {
                  setMyGuest(g);
                  setSentNote(`${g.name} is packed and ready: look for them in the queue from ${arrives}.`);
                  sfx.happy();
                  setSheet('result');
                }}
              />
            )}
          </div>
        </>
      )}
    </div>
  );
};

const MOOD_BG: Record<string, [string, string]> = {
  morning: ['#fff3e2', '#f6c9b4'],
  noon: ['#fff8de', '#f3dc9f'],
  dusk: ['#ffdcb4', '#ea9a88'],
  night: ['#3a3868', '#17162f'],
};

createRoot(document.getElementById('root')!).render(<App />);
