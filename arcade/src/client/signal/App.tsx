import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { dayNumber, msToNextDay } from '../../shared/core';
import type { SignalMe, SignalResults, SignalState, SubmitResponse } from '../../shared/signal/api';
import { decodeCustom, planFor } from '../../shared/signal/custom';
import { DEVICE_REACTION, DEVICE_VERB, type Plan } from '../../shared/signal/plan';
import { coverage, placeable, scoreOf } from '../../shared/signal/signal';
import { api, goTo, postData, username } from '../lib/platform';
import { Gadget, Icon, Router } from './art';
import { Board } from './Board';
import { Editor } from './Editor';
import { isMuted, setMuted, sfx } from './sfx';

type Drag = { k: number; from: number; x: number; y: number; sx: number; sy: number; moved: boolean };
type View = 'mine' | 'best' | 'crowd';

const useCountUp = (target: number): number => {
  const [v, setV] = useState(target);
  const ref = useRef(target);
  useEffect(() => {
    const from = ref.current;
    if (from === target) return;
    const t0 = performance.now();
    let raf = 0;
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / 260);
      const val = Math.round(from + (target - from) * (1 - Math.pow(1 - p, 3)));
      ref.current = val;
      setV(val);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target]);
  return v;
};

const fmtCountdown = (ms: number): string => {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h > 0 ? `${h}h ${String(m).padStart(2, '0')}m` : `${m}m ${String(s % 60).padStart(2, '0')}s`;
};

const PIECE_LABEL = { big: 'Big', std: 'Router', mini: 'Mini' } as const;

export const App = () => {
  const plan: Plan = useMemo(() => planFor(postData.day, postData.custom), []);
  const customInfo = useMemo(() => decodeCustom(postData.custom), []);
  const okCells = useMemo(() => new Set(placeable(plan)), [plan]);

  const [state, setState] = useState<SignalState | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [placement, setPlacement] = useState<number[]>(() => plan.pieces.map(() => -1));
  const [selected, setSelected] = useState<number | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [hover, setHover] = useState(-1);
  const [results, setResults] = useState<SignalResults | null>(null);
  const [me, setMe] = useState<SignalMe | null>(null);
  const [busy, setBusy] = useState(false);
  const [view, setView] = useState<View>('mine');
  const [pulse, setPulse] = useState<Set<number>>(new Set());
  const [bubble, setBubble] = useState<number | null>(null);
  const [muted, setMutedState] = useState(isMuted());
  const [touched, setTouched] = useState(false);
  const [composer, setComposer] = useState(false);
  const [note, setNote] = useState('');
  const [commented, setCommented] = useState<'no' | 'sending' | 'yes' | 'error'>('no');
  const [editing, setEditing] = useState(() => new URLSearchParams(location.search).has('edit'));
  const [now, setNow] = useState(Date.now());
  const [justWentLive, setJustWentLive] = useState(false);
  const [waveFrom, setWaveFrom] = useState<number | null>(null);
  const [booting, setBooting] = useState(false);
  const [help, setHelp] = useState(false);

  const boardRef = useRef<SVGSVGElement>(null);
  const done = !!results;

  useEffect(() => {
    api<SignalState>('/api/signal/state')
      .then((s) => {
        setState(s);
        setMe(s.me);
        if (s.placement && s.results) {
          setPlacement(s.placement);
          setResults(s.results);
        }
      })
      .catch((e) => {
        console.error(e);
        setLoadError(true);
      });
  }, []);

  useEffect(() => {
    if (!done) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [done]);

  const cellAt = useCallback(
    (cx: number, cy: number): number => {
      const el = boardRef.current;
      if (!el) return -1;
      const r = el.getBoundingClientRect();
      const ux = ((cx - r.left) / r.width) * (plan.w * 10 + 4) - 2;
      const uy = ((cy - r.top) / r.height) * (plan.h * 10 + 4) - 2;
      const x = Math.floor(ux / 10);
      const y = Math.floor(uy / 10);
      if (x < 0 || y < 0 || x >= plan.w || y >= plan.h) return -1;
      return y * plan.w + x;
    },
    [plan]
  );

  const wave = (cell: number) => {
    setWaveFrom(cell);
    window.setTimeout(() => setWaveFrom(null), 900);
  };

  const canDrop = useCallback((k: number, cell: number) => cell >= 0 && okCells.has(cell) && !placement.some((c, j) => j !== k && c === cell), [okCells, placement]);

  // What the board shows right now (live preview while dragging).
  const shown = useMemo(() => {
    if (done) {
      if (view === 'best' && results) return results.bestPlacement;
      return placement;
    }
    if (drag && drag.moved) {
      const p = placement.slice();
      p[drag.k] = canDrop(drag.k, hover) ? hover : -1;
      return p;
    }
    return placement;
  }, [done, view, results, placement, drag, hover, canDrop]);

  const bars = useMemo(() => coverage(plan, shown), [plan, shown]);
  const score = useMemo(() => scoreOf(plan, bars), [plan, bars]);
  const shownScore = useCountUp(score);
  const fullDevices = plan.devices.filter((d) => bars[d.cell] === 3).length;
  const allPlaced = placement.every((c) => c >= 0);

  // Gadgets hop and chirp when they reach full bars.
  const prevFull = useRef<Set<number>>(new Set());
  useEffect(() => {
    const nowFull = new Set(plan.devices.filter((d) => bars[d.cell] === 3).map((d) => d.cell));
    const fresh = [...nowFull].filter((c) => !prevFull.current.has(c));
    prevFull.current = nowFull;
    if (fresh.length && touched && !drag?.moved) {
      setPulse(new Set(fresh));
      const t = setTimeout(() => setPulse(new Set()), 600);
      return () => clearTimeout(t);
    }
    return;
  }, [bars, plan, touched, drag]);

  const startDrag = (k: number, from: number, e: React.PointerEvent) => {
    if (done || busy || booting) return;
    e.preventDefault();
    setTouched(true);
    setBubble(null);
    sfx.pick();
    setDrag({ k, from, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, moved: false });
    setHover(cellAt(e.clientX, e.clientY - 28));
  };

  useEffect(() => {
    if (!drag) return;
    const move = (e: PointerEvent) => {
      const moved = drag.moved || Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 7;
      setDrag({ ...drag, x: e.clientX, y: e.clientY, moved });
      const cell = cellAt(e.clientX, e.clientY - (moved ? 28 : 0));
      setHover((h) => {
        if (h !== cell && moved && canDrop(drag.k, cell)) sfx.hover();
        return cell;
      });
    };
    const up = (e: PointerEvent) => {
      const cell = cellAt(e.clientX, e.clientY - (drag.moved ? 28 : 0));
      if (!drag.moved) {
        // A tap selects (or unselects) the piece for tap-to-place.
        setSelected((s) => (s === drag.k ? null : drag.k));
      } else if (canDrop(drag.k, cell)) {
        const p = placement.slice();
        p[drag.k] = cell;
        setPlacement(p);
        setSelected(null);
        sfx.place();
        wave(cell);
      } else if (cell < 0) {
        const p = placement.slice();
        p[drag.k] = -1;
        setPlacement(p);
        sfx.back();
      } else {
        sfx.nope();
      }
      setDrag(null);
      setHover(-1);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };
  }, [drag, placement, cellAt, canDrop]);

  const onBoardDown = (e: React.PointerEvent<SVGSVGElement>) => {
    const cell = cellAt(e.clientX, e.clientY);
    if (cell < 0) return;
    const dev = plan.devices.findIndex((d) => d.cell === cell);
    if (dev >= 0) {
      sfx.tap();
      setBubble((b) => (b === dev ? null : dev));
      return;
    }
    setBubble(null);
    if (done || booting) return;
    const k = placement.indexOf(cell);
    if (k >= 0) {
      startDrag(k, cell, e);
      return;
    }
    if (selected !== null) {
      if (canDrop(selected, cell)) {
        const p = placement.slice();
        p[selected] = cell;
        setPlacement(p);
        setSelected(null);
        setTouched(true);
        sfx.place();
        wave(cell);
      } else sfx.nope();
    }
  };

  const goLive = async () => {
    if (!allPlaced || busy) return;
    setBusy(true);
    setBooting(true);
    setSelected(null);
    setBubble(null);
    sfx.live();
    const request = api<SubmitResponse>('/api/signal/submit', { placement }).catch((e) => {
      console.error(e);
      return null;
    });
    // Each gadget checks its signal in turn: a short, readable moment before the verdict.
    const order = plan.devices.slice().sort((a, b) => a.cell - b.cell);
    for (const d of order) {
      await new Promise((r) => setTimeout(r, 230));
      setPulse(new Set([d.cell]));
      setBubble(plan.devices.indexOf(d));
      sfx.bars(bars[d.cell] ?? 0);
      if ((bars[d.cell] ?? 0) === 0) sfx.nope();
    }
    await new Promise((r) => setTimeout(r, 420));
    setBubble(null);
    setPulse(new Set());
    const res = await request;
    setBooting(false);
    setBusy(false);
    if (res && res.ok) {
      setJustWentLive(true);
      setResults(res.results);
      setMe(res.me);
      [0, 1, 2].slice(0, res.results.stars).forEach((i) => sfx.star(i));
    } else {
      setLoadError(true);
    }
  };

  const sendComment = async () => {
    setCommented('sending');
    try {
      const r = await api<{ ok: boolean }>('/api/signal/comment', { note });
      setCommented(r.ok ? 'yes' : 'error');
      if (r.ok) setComposer(false);
    } catch {
      setCommented('error');
    }
  };

  if (editing) return <Editor base={plan} onClose={() => setEditing(false)} />;

  const title = plan.name;
  const sub = customInfo ? `A flat by u/${state?.author ?? customInfo.author}` : `Full Bars #${dayNumber(postData.day)}`;
  const yest = state?.yesterday && state.isDaily ? `Yesterday ${state.yesterday.perfects} of ${state.yesterday.players} found the perfect setup.` : null;
  const dev = bubble !== null ? plan.devices[bubble] : null;
  const firstHint = !touched && !done && placement.every((c) => c < 0);
  const hasBrick = plan.wallE.includes(2) || plan.wallS.includes(2);
  const placedCount = placement.filter((c) => c >= 0).length;
  const tip = booting
    ? 'Going live…'
    : allPlaced
      ? 'One go-live per flat. Nudge things until you are sure.'
      : placedCount === 0
        ? (yest ?? plan.blurb)
        : placedCount === 1
          ? 'Gadgets count triple. Get them to full bars.'
          : plan.blocked.length > 0 && placedCount === 2
            ? 'Striped rooms are off limits for routers. Landlord\u2019s rules.'
            : hasBrick
              ? 'Orange brick soaks up the most signal.'
            : 'Walls weaken the signal. Doorways let it through.';
  const targets = state?.targets ?? null;
  const approxBest = targets ? targets.two / 0.9 : 0;
  const liveStars = targets ? (score >= targets.two ? 2 : score >= targets.one ? 1 : 0) : 0;
  const stars = results?.stars ?? 0;

  return (
    <div className={`fb ${done ? 'done' : ''}`}>
      <header className="top">
        <div className="titles">
          <div className="eyebrow">{sub}</div>
          <h1>{title}</h1>
        </div>
        <div className="topBtns">
          <button className="icon" aria-label="How to play" onClick={() => (sfx.tap(), setHelp(true))}>
            <Icon name="help" />
          </button>
          <button
            className="icon"
            aria-label={muted ? 'Sound on' : 'Sound off'}
            onClick={() => {
              setMuted(!muted);
              setMutedState(!muted);
            }}
          >
            <Icon name={muted ? 'mute' : 'sound'} />
          </button>
        </div>
      </header>

      <div className="hud">
        <div className="score">
          <span className="num">{shownScore}</span>
          <span className="unit">bars</span>
        </div>
        <div className="gadgets" aria-label={`${fullDevices} of ${plan.devices.length} gadgets at full bars`}>
          {plan.devices.map((d, i) => (
            <span key={i} className={`pip b${bars[d.cell] ?? 0}`} />
          ))}
          <span className="pipText">
            {fullDevices}/{plan.devices.length} happy
          </span>
        </div>
      </div>
      {targets && (
        <div className={`meter ${done ? 'final' : ''}`} aria-label={`${done ? stars : liveStars} stars so far`}>
          <div className="track">
            <div className="fill" style={{ width: `${Math.min(100, (score / approxBest) * 100)}%` }} />
          </div>
          <span className={`mark ${(done ? stars : liveStars) >= 1 ? 'on' : ''}`} style={{ left: `${(targets.one / approxBest) * 100}%` }}>
            ★
          </span>
          <span className={`mark ${(done ? stars : liveStars) >= 2 ? 'on' : ''}`} style={{ left: `${(targets.two / approxBest) * 100}%` }}>
            ★
          </span>
          <span className={`mark last ${done && stars >= 3 ? 'on' : ''}`} style={{ left: '100%' }}>
            {done ? '★' : '?'}
          </span>
        </div>
      )}

      <div className="stage">
        <div className="boardWrap">
          <div className="boardBox" style={{ ['--ratio' as string]: `${plan.w * 10 + 4} / ${plan.h * 10 + 4}` }}>
          <Board
            ref={boardRef}
            plan={plan}
            bars={bars}
            placement={shown}
            ghost={drag && drag.moved && hover >= 0 ? { k: drag.k, cell: hover, ok: canDrop(drag.k, hover) } : null}
            selected={selected}
            hidePiece={drag && drag.moved ? drag.k : null}
            gold={done && view === 'best'}
            heat={done && view === 'crowd' ? (results?.heat ?? null) : null}
            pulse={pulse}
            live={done}
            waveFrom={drag?.moved ? null : waveFrom}
            onPointerDown={onBoardDown}
          />
          {dev && (
            <div
              className="bubble"
              style={{
                left: `${(((dev.cell % plan.w) * 10 + 7) / (plan.w * 10 + 4)) * 100}%`,
                top: `${((Math.floor(dev.cell / plan.w) * 10 + 2) / (plan.h * 10 + 4)) * 100}%`,
              }}
            >
              {booting || done ? (
                <>
                  <b>{dev.who}:</b> {DEVICE_REACTION[dev.kind][bars[dev.cell] ?? 0]}
                </>
              ) : (
                <>
                  <b>{dev.who}</b> {DEVICE_VERB[dev.kind]}.{' '}
                  <span>{['No signal!', 'One bar…', 'Two bars.', 'Full bars!'][bars[dev.cell] ?? 0]}</span>
                </>
              )}
            </div>
          )}
          </div>
        </div>

        {!done ? (
          <footer className="dock">
            {firstHint && <div className="hint">Drag a router into the flat</div>}
            <div className="tray">
              {plan.pieces.map((p, k) => {
                const inTray = placement[k]! < 0 && !(drag?.k === k && drag.moved);
                return (
                  <button
                    key={k}
                    className={`slot ${inTray ? '' : 'empty'} ${selected === k ? 'selected' : ''}`}
                    onPointerDown={(e) => inTray && startDrag(k, -1, e)}
                    aria-label={`${PIECE_LABEL[p.kind]} router, reach ${p.power}`}
                  >
                    <svg viewBox="0 0 10 10">{inTray && <Router kind={p.kind} awake={false} />}</svg>
                    <span className="reach">reach {p.power}</span>
                  </button>
                );
              })}
            </div>
            <button className="go" disabled={!allPlaced || busy} onClick={goLive}>
              {busy ? 'Checking signal…' : allPlaced ? 'Go live' : `Place ${placement.filter((c) => c < 0).length} more`}
            </button>
            <div className="fine">{tip}</div>
          </footer>
        ) : (
          <section className={`sheet ${justWentLive ? 'enter' : ''}`}>
            <div className="headline">
              <div className="pct">
                {results!.pct}
                <small>%</small>
              </div>
              <div className="verdict">
                <div className="stars" aria-label={`${stars} of 3 stars`}>
                  {[0, 1, 2].map((i) => (
                    <span key={i} className={i < stars ? 'on' : ''} style={{ animationDelay: `${0.5 + i * 0.22}s` }}>
                      ★
                    </span>
                  ))}
                </div>
                <div className="line">
                  {results!.score >= results!.best ? 'Full bars. That is the best possible setup.' : `You got ${results!.score}. The best possible is ${results!.best}.`}
                </div>
                {results!.house > 0 && (
                  <div className="house">
                    {results!.score > results!.house
                      ? `You beat the landlord\u2019s quick setup (${results!.house}).`
                      : results!.score === results!.house
                        ? `Level with the landlord\u2019s quick setup (${results!.house}).`
                        : `The landlord\u2019s quick setup got ${results!.house}. Ouch.`}
                  </div>
                )}
              </div>
            </div>

            <div className="seg" role="tablist">
              {(['mine', 'best', 'crowd'] as View[]).map((v) => (
                <button key={v} role="tab" aria-selected={view === v} className={view === v ? 'on' : ''} onClick={() => (sfx.tap(), setView(v))}>
                  {v === 'mine' ? 'Yours' : v === 'best' ? 'Best setup' : 'Everyone'}
                </button>
              ))}
            </div>

            <div className="facts">
              <div>
                <b>{results!.beat === null ? 'First in' : `Beat ${results!.beat}%`}</b>
                <span>{results!.beat === null ? 'nobody else has gone live yet' : `of ${results!.players - (me?.name ? 1 : 0)} other${results!.players - (me?.name ? 1 : 0) === 1 ? '' : 's'}`}</span>
              </div>
              <div>
                <b>{results!.perfects}</b>
                <span>found the best setup</span>
              </div>
              {state?.isDaily !== false && (
                <div>
                  <b>{me?.name ? `${me.streak} day${me.streak === 1 ? '' : 's'}` : 'Log in'}</b>
                  <span>{me?.name ? 'streak' : 'to keep a streak'}</span>
                </div>
              )}
            </div>

            {composer ? (
              <div className="composer">
                <textarea value={note} maxLength={280} placeholder="Say something about your setup (optional)" onChange={(e) => setNote(e.target.value)} />
                <div className="row">
                  <button className="ghostBtn" onClick={() => setComposer(false)}>
                    Cancel
                  </button>
                  <button className="primary" disabled={commented === 'sending'} onClick={sendComment}>
                    {commented === 'sending' ? 'Posting…' : 'Post comment'}
                  </button>
                </div>
                {commented === 'error' && <div className="err">Could not post that. Try again.</div>}
              </div>
            ) : (
              <div className="actions">
                <button className="primary" onClick={() => setEditing(true)}>
                  Draw your own flat
                </button>
                {username && (
                  <button className="ghostBtn" disabled={commented === 'yes'} onClick={() => setComposer(true)}>
                    {commented === 'yes' ? 'Comment posted' : 'Comment my result'}
                  </button>
                )}
              </div>
            )}
            {results!.top.length > 1 && (
              <div className="topline">
                {results!.top.slice(0, 3).map((p, i) => (
                  <span key={p.name} className={p.name === me?.name ? 'me' : ''}>
                    {i + 1}. u/{p.name} <b>{p.score}</b>
                  </span>
                ))}
              </div>
            )}
            {state && state.community.length > 0 && !composer && (
              <div className="community">
                <span>Flats by players</span>
                {state.community.slice(0, 3).map((f) => (
                  <button key={f.postId} onClick={() => goTo(`https://www.reddit.com/r/${state.subreddit}/comments/${f.postId.replace(/^t3_/, '')}`)}>
                    {f.name} <small>u/{f.author}</small>
                  </button>
                ))}
              </div>
            )}
            {state?.isDaily !== false && <div className="fine">Next flat in {fmtCountdown(msToNextDay(new Date(now)))}</div>}
          </section>
        )}
      </div>

      {drag && drag.moved && (
        <svg className="floating" viewBox="0 0 10 10" style={{ left: drag.x, top: drag.y - 28 }}>
          <Router kind={plan.pieces[drag.k]!.kind} />
        </svg>
      )}
      {help && (
        <div className="helpWrap" onClick={() => setHelp(false)}>
          <div className="helpCard" onClick={(e) => e.stopPropagation()}>
            <h2>How to play</h2>
            <div className="rule">
              <svg viewBox="0 0 10 10">
                <Router kind="std" />
              </svg>
              <p>
                <b>Drag every router into the flat.</b> Signal fades with each step. Bigger routers reach further.
              </p>
            </div>
            <div className="rule">
              <svg viewBox="0 0 10 10">
                <path d="M5 1v8" stroke="#17223b" strokeWidth="1.4" strokeLinecap="round" />
                <path d="M8 1v8" stroke="#e8743f" strokeWidth="2.6" />
                <path d="M1.2 3.5a3.6 3.6 0 0 1 0 3.6" stroke="#17223b" strokeWidth=".7" fill="none" strokeDasharray="1 .8" />
              </svg>
              <p>
                <b>Walls soak up signal, brick soaks up more.</b> Doorways let it through.
              </p>
            </div>
            <div className="rule">
              <svg viewBox="0 0 10 10">
                <Gadget kind="laptop" bars={3} />
              </svg>
              <p>
                <b>Gadgets count triple.</b> Tap one to see who is waiting on it.
              </p>
            </div>
            <div className="rule">
              <span className="bigStar">★</span>
              <p>
                <b>One go-live per flat.</b> Two stars are shown as you earn them. The third is the best possible setup: can you find it?
              </p>
            </div>
            <button className="primary" onClick={() => setHelp(false)}>
              Got it
            </button>
          </div>
        </div>
      )}
      {loadError && <div className="toast">Could not reach the server. Your setup will not be saved.</div>}
    </div>
  );
};
