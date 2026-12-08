// The Candy Lab: mix up to three candies in the beaker, colour and name the new candy, enter it in
// today's taste test, and vote for three others.
import { useEffect, useEffectEvent, useMemo, useRef, useState, type CSSProperties, type RefObject } from 'react';
import benchUrl from './img/lab/bg.webp';
import flaskUrl from './img/lab/flask.webp';
import './lab.css';
import { addDays } from '../../shared/core';
import { CANDIES, CANDY, type CandyId } from '../../shared/farm/candies';
import type { LabOp, LabState } from '../../shared/farm/api';
import {
  NAME_WORDS,
  PATTERNS,
  SWATCHES,
  VOTES_PER_DAY,
  contestNow,
  grannyEntries,
  nameOf,
  pickWinner,
  randomRecipe,
  type Invention,
  type Pattern,
  type Recipe,
} from '../../shared/farm/lab';
import type { Farm } from '../../shared/farm/rules';
import { CandyArt, Coin, MenuIcon } from './art';
import { LabStage, lookOf } from './field3d/labstage';
import { RecipeArt } from './recipeart';
import { loadModels } from './field3d/models';
import { FINISH_NAME } from './field3d/plants';
import { sfx } from './sound';
import { store } from './store';
import { span } from './util';

type Toast = (t: string, tone?: 'good' | 'bad') => void;
type Tab = 'make' | 'taste';

/** Without the server (the local look test), the Lab still opens: Granny's candies, nothing to send. */
const offlineState = (now: number): LabState => {
  const { day, closesAt } = contestNow(now);
  const win = pickWinner(grannyEntries(addDays(day, -1)));
  return { now, day, closesAt, cotd: win ? { ...win, won: day } : null, entries: grannyEntries(day), mine: null, voted: [], votesLeft: VOTES_PER_DAY, hall: win ? [{ ...win, won: day }] : [], canPlay: false };
};

/** The Lab's state from the server, with the clock lined up to the server's. */
export const fetchLab = async (): Promise<LabState | null> => {
  if (store.offline) return offlineState(Date.now());
  try {
    const res = await fetch('/api/lab');
    if (!res.ok) return null;
    return (await res.json()) as LabState;
  } catch {
    return null;
  }
};

const post = async (path: string, body: unknown): Promise<LabOp | null> => {
  try {
    const res = await fetch(`/api/lab/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    return (await res.json()) as LabOp;
  } catch {
    return null;
  }
};

/** The time left in today's taste test, ticking every second. */
const useLeft = (lab: LabState | null): number | null => {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);
  if (!lab) return null;
  // The server's clock, carried forward by the local one.
  const skew = lab.now - (lab.at ?? lab.now);
  return Math.max(0, lab.closesAt - (now + skew));
};

/** The candy turning on its plate. */
const Preview = ({ mix, recipe, style }: { mix: CandyId[]; recipe: Recipe; style: CSSProperties }) => {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const stage = useRef<LabStage | null>(null);
  const want = useRef({ mix, recipe });
  useEffect(() => {
    want.current = { mix, recipe };
    stage.current?.show(mix, lookOf(recipe));
  }, [mix, recipe]);
  useEffect(() => {
    let raf = 0;
    let gone = false;
    let last = performance.now();
    void loadModels().then((m) => {
      if (gone || !canvas.current) return;
      const s = new LabStage(m, { canvas: canvas.current });
      stage.current = s;
      s.show(want.current.mix, lookOf(want.current.recipe));
      const loop = (t: number) => {
        raf = requestAnimationFrame(loop);
        const el = box.current;
        if (!el) return;
        const dt = Math.min(0.05, (t - last) / 1000);
        last = t;
        s.render(el.clientWidth || 1, el.clientHeight || 1, dt);
      };
      raf = requestAnimationFrame(loop);
    });
    return () => {
      gone = true;
      cancelAnimationFrame(raf);
      stage.current?.dispose();
      stage.current = null;
    };
  }, []);
  return (
    <div className="lb-preview" ref={box} style={style}>
      <canvas ref={canvas} />
      <i className="lb-shadow" aria-hidden="true" />
    </div>
  );
};

/** Where the bench top of the backdrop lands on bg.webp (a fraction from the top), from tools/models/lab.py. */
const BENCH_TOP = 0.6202;
/** The underside of the shelf plank on bg.webp (a fraction from the top). */
const SHELF_BOTTOM = 0.25;
/** The flask's base on flask.webp (a fraction from the top), from the same script. */
const FLASK_BASE = 0.8906;
/** The inside of the flask on flask.webp, for the potion's clip. */
const FLASK_INSIDE = [[0.1465, 0.8906], [0.0679, 0.864], [0.0385, 0.802], [0.0679, 0.7133], [0.2054, 0.4829], [0.3331, 0.3056], [0.3576, 0.2524], [0.3576, 0.0929], [0.6424, 0.0929], [0.6424, 0.2524], [0.6669, 0.3056], [0.7946, 0.4829], [0.9321, 0.7133], [0.9615, 0.802], [0.9321, 0.864], [0.8535, 0.8906]];
const FLASK_CLIP = `polygon(${FLASK_INSIDE.map(([x, y]) => `${(x! * 100).toFixed(2)}% ${(y! * 100).toFixed(2)}%`).join(', ')})`;

/**
 * The backdrop covers the stage, anchored to its bottom; this works out where its bench top sits (px up
 * from the stage's bottom) and how tall the flask can stand on it.
 */
const useBench = (ref: RefObject<HTMLDivElement | null>): { bench: number; flask: number } => {
  const [m, setM] = useState({ bench: 120, flask: 200 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      const scale = Math.max(h / 1000, w / 1600);
      const bench = (1 - BENCH_TOP) * 1000 * scale;
      // The flask stands on the bench and stays under the shelf plank (a quarter of the way down the picture).
      const shelf = Math.max(0, SHELF_BOTTOM * 1000 * scale - Math.max(0, 1000 * scale - h));
      setM({ bench, flask: Math.max(80, Math.min(250, (h - bench - shelf - 6) / FLASK_BASE)) });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return m;
};

/**
 * The flask: the rendered glass (tools/models/lab.py) over a potion painted behind it, clipped to the
 * inside of the glass. The candies dropped in float in the potion, which rises and takes the first
 * candy's colour; it bubbles the whole time and boils with steam while it brews.
 */
const Beaker = ({ slots, brewing, shake, style }: { slots: CandyId[]; brewing: boolean; shake: number; style: CSSProperties }) => {
  const c = slots[0] ? CANDY[slots[0]].color : '#ff9ccd';
  // The inside runs from the neck top (9%) to the base (89%) of the picture: a fifth full when empty, up by a slot each.
  const level = (1 - FLASK_BASE) + (FLASK_BASE - 0.0929) * (0.2 + slots.length * 0.19);
  return (
    <div key={shake} className={`lb-beaker ${brewing ? 'brewing' : ''} ${shake ? 'shake' : ''}`} style={style} aria-hidden="true">
      <div className="lb-inside" style={{ clipPath: FLASK_CLIP }}>
        <div className="lb-potion" style={{ height: `${level * 100}%`, background: `linear-gradient(${c} , color-mix(in srgb, ${c} 70%, #3a1670))` }}>
          <i />
          <i />
          <i />
          <i />
          <i />
        </div>
        <div className="lb-drops">
          {slots.map((cc, k) => (
            <span key={`${cc}${k}`} style={{ left: `${32 + k * 18}%`, bottom: `${14 + (k % 2) * 8}%` }}>
              <CandyArt c={cc} size={38} />
            </span>
          ))}
        </div>
      </div>
      <img className="lb-glass" src={flaskUrl} alt="" draggable={false} />
      {brewing && (
        <span className="lb-steam">
          <i />
          <i />
          <i />
        </span>
      )}
    </div>
  );
};

const ROLE = ['Base', 'On top', 'Finish'];

/** A colour from the two sliders: hue all round, and from deep to pale. */
const hsl = (h: number, l: number): string => {
  const s = 0.85;
  const L = l / 100;
  const a = s * Math.min(L, 1 - L);
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    const c = L - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(c * 255)
      .toString(16)
      .padStart(2, '0');
  };
  return `#${f(0)}${f(8)}${f(4)}`;
};

const PatternTile = ({ p, a, b }: { p: Pattern; a: string; b: string }) => {
  const bg: Record<Pattern, string> = {
    solid: a,
    stripes: `repeating-linear-gradient(135deg, ${a} 0 8px, ${b} 8px 16px)`,
    dots: `radial-gradient(${b} 28%, transparent 30%) 0 0 / 14px 14px, ${a}`,
    swirl: `repeating-conic-gradient(from 0deg at 50% 50%, ${a} 0 30deg, ${b} 30deg 60deg)`,
  };
  return <span className="lb-pat-tile" style={{ background: bg[p] }} />;
};

const PATTERN_NAME: Record<Pattern, string> = { solid: 'Plain', stripes: 'Stripes', dots: 'Dots', swirl: 'Swirl' };

const randomName = (): [number, number, number] => [0, 1, 2].map((i) => Math.floor(Math.random() * NAME_WORDS[i]!.length)) as [number, number, number];

/** The Make side: fill the beaker, brew, then colour, pattern and name the candy, and enter it. */
const Make = ({ lab, left, toast, entered }: { lab: LabState; left: number | null; toast: Toast; entered: (op: LabOp) => void }) => {
  const [slots, setSlots] = useState<CandyId[]>([]);
  const [step, setStep] = useState<'mix' | 'brew' | 'style'>('mix');
  const [mix, setMix] = useState<CandyId[]>([]);
  const [colors, setColors] = useState<[string, string]>(['#ff5c8a', '#ffffff']);
  const [pattern, setPattern] = useState<Pattern>('stripes');
  const [name, setName] = useState<[number, number, number]>([0, 0, 0]);
  const [pot, setPot] = useState<0 | 1>(0);
  const [part, setPart] = useState<'colour' | 'pattern' | 'name'>('colour');
  const [custom, setCustom] = useState<{ h: number; l: number } | null>(null);
  const [shake, setShake] = useState(0);
  const [busy, setBusy] = useState(false);
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const recipe: Recipe = useMemo(() => ({ mix, colors, pattern, name }), [mix, colors, pattern, name]);
  const stage = useRef<HTMLDivElement>(null);
  const bench = useBench(stage);
  const mine = lab.mine ? lab.entries.find((e) => e.id === lab.mine) : undefined;

  const drop = (c: CandyId) => {
    if (step !== 'mix') return;
    if (slots.length >= 3) {
      setShake((k) => k + 1);
      toast('The beaker holds three candies. Tap one to take it out', 'bad');
      return;
    }
    sfx('plant');
    setSlots([...slots, c]);
  };
  const brew = (m: CandyId[], fresh: Partial<Recipe> = {}, quick = false) => {
    setMix(m);
    setStep('brew');
    sfx('brew');
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(
      () => {
        if (fresh.colors) setColors(fresh.colors);
        if (fresh.pattern) setPattern(fresh.pattern);
        if (fresh.name) setName(fresh.name);
        setStep('style');
        sfx('pop');
      },
      quick ? 1100 : 2400,
    );
  };
  const mixIt = () => {
    if (!slots.length) return;
    const a = slots[0]!;
    const b = slots[1] ?? slots[0]!;
    // Starting colours come from the candies themselves; everything can be changed after.
    const second = CANDY[b].color === CANDY[a].color ? '#ffffff' : CANDY[b].color;
    brew(slots, { colors: [CANDY[a].color, second], pattern: slots.length > 1 ? 'stripes' : 'solid', name: randomName() });
  };
  const mystery = () => {
    const r = randomRecipe(`mystery:${Date.now()}:${Math.random()}`, CANDIES.map((c) => c.id));
    setSlots(r.mix);
    brew(r.mix, r);
  };
  const swap = () => {
    if (mix.length < 2) return;
    const m = [mix[1]!, mix[0]!, ...mix.slice(2)];
    setSlots(m);
    brew(m, {}, true);
  };
  const paint = (hex: string) => setColors((c) => (pot === 0 ? [hex, c[1]] : [c[0], hex]));
  const enter = async () => {
    if (!lab.canPlay) return toast('Open the game on Reddit to enter a candy', 'bad');
    setBusy(true);
    const r = await post('enter', { recipe });
    setBusy(false);
    if (!r) return toast('Could not reach the Lab', 'bad');
    if (!r.ok) return toast(r.msg, 'bad');
    sfx('ching');
    toast(r.msg, 'good');
    entered(r);
  };

  return (
    <div className={`lb-make step-${step}`}>
      <div className="lb-stage" ref={stage}>
        {/* The lab bench and its shelf of jars (tools/models/lab.py), covering the stage from the bottom. */}
        <img className="lb-scene" src={benchUrl} alt="" draggable={false} />
        {step === 'style' && mix.length > 0 ? (
          <Preview mix={mix} recipe={recipe} style={{ bottom: bench.bench - 6, height: bench.flask * 1.06 }} />
        ) : (
          <Beaker slots={step === 'brew' ? mix : slots} brewing={step === 'brew'} shake={shake} style={{ bottom: bench.bench - bench.flask * (1 - FLASK_BASE) - 2, height: bench.flask }} />
        )}
        {step === 'brew' && (
          <div className="lb-brew-bar" role="status" style={{ bottom: Math.max(4, bench.bench - 48) }}>
            <b>Brewing…</b>
            <i>
              <i />
            </i>
          </div>
        )}
        {step === 'style' && (
          <div className="lb-recipe">
            {mix.map((c, k) => (
              <span key={k}>
                <small>{ROLE[k]}</small>
                {k === 2 && c !== 'special' ? FINISH_NAME[c] : CANDY[c].name}
              </span>
            ))}
            {mix.length > 1 && (
              <button type="button" className="lb-swap" onClick={swap} aria-label="Swap the first two and brew again">
                ⇄
              </button>
            )}
          </div>
        )}
      </div>

      {step !== 'style' && (
        <div className="lb-panel">
          {/* Already entered today: say so up front; the flask still works for fun. */}
          {mine && step === 'mix' && (
            <div className="lb-mine">
              <RecipeArt recipe={mine.recipe} size={40} />
              <span>
                <b>{nameOf(mine.recipe)} is in today's taste test</b>
                <small>One candy a day. Tomorrow's opens in {left === null ? 'a while' : span(left)}.</small>
              </span>
            </div>
          )}
          <div className="lb-slots">
            {[0, 1, 2].map((k) => {
              const c = slots[k];
              return (
                <button
                  key={k}
                  type="button"
                  className={`lb-slot ${c ? 'full' : ''}`}
                  disabled={!c || step !== 'mix'}
                  onClick={() => setSlots(slots.filter((_, i) => i !== k))}
                  aria-label={c ? `Take ${CANDY[c].name} out` : `${ROLE[k]}: empty`}
                >
                  {c ? <CandyArt c={c} size={34} /> : <i>{k + 1}</i>}
                  <small>{ROLE[k]}</small>
                </button>
              );
            })}
          </div>
          <div className="lb-shelf" role="group" aria-label="Candies to drop in">
            {CANDIES.map((c) => (
              <button key={c.id} type="button" className="lb-jar" onClick={() => drop(c.id)} disabled={step !== 'mix'} aria-label={`Drop in ${c.name}`}>
                <CandyArt c={c.id} size={36} />
              </button>
            ))}
          </div>
          <div className="lb-go">
            <button type="button" className="lb-btn lb-mystery" onClick={mystery} disabled={step !== 'mix'}>
              🎲 Throw it all in
            </button>
            <button type="button" className="lb-btn lb-mix" onClick={mixIt} disabled={!slots.length || step !== 'mix'}>
              Mix!
            </button>
          </div>
        </div>
      )}

      {step === 'style' && (
        <div className="lb-panel">
          <div className="lb-name">
            <b>{nameOf(recipe)}</b>
          </div>
          <div className="lb-parts" role="tablist">
            {(['colour', 'pattern', 'name'] as const).map((p) => (
              <button key={p} type="button" role="tab" aria-selected={part === p} className={part === p ? 'on' : ''} onClick={() => setPart(p)}>
                {p === 'colour' ? 'Colours' : p === 'pattern' ? 'Pattern' : 'Name'}
              </button>
            ))}
          </div>
          {part === 'colour' && (
            <div className="lb-colours">
              <div className="lb-pots">
                {([0, 1] as const).map((k) => (
                  <button key={k} type="button" className={`lb-pot ${pot === k ? 'on' : ''}`} onClick={() => setPot(k)}>
                    <i style={{ background: colors[k] }} />
                    {k === 0 ? 'Main' : 'Second'}
                  </button>
                ))}
              </div>
              <div className="lb-swatches">
                {SWATCHES.map((hex) => (
                  <button key={hex} type="button" className={`lb-sw ${colors[pot] === hex ? 'on' : ''}`} style={{ background: hex }} onClick={() => paint(hex)} aria-label={`Colour ${hex}`} />
                ))}
                <button type="button" className={`lb-sw lb-sw-any ${custom ? 'on' : ''}`} onClick={() => setCustom(custom ? null : { h: 300, l: 60 })} aria-label="Any colour">
                  +
                </button>
              </div>
              {custom && (
                <div className="lb-any">
                  <input
                    type="range"
                    min={0}
                    max={359}
                    value={custom.h}
                    className="lb-hue"
                    aria-label="Colour"
                    onChange={(e) => {
                      const v = { h: Number(e.target.value), l: custom.l };
                      setCustom(v);
                      paint(hsl(v.h, v.l));
                    }}
                  />
                  <input
                    type="range"
                    min={25}
                    max={88}
                    value={custom.l}
                    className="lb-light"
                    style={{ background: `linear-gradient(90deg, ${hsl(custom.h, 25)}, ${hsl(custom.h, 55)}, ${hsl(custom.h, 88)})` }}
                    aria-label="Light or dark"
                    onChange={(e) => {
                      const v = { h: custom.h, l: Number(e.target.value) };
                      setCustom(v);
                      paint(hsl(v.h, v.l));
                    }}
                  />
                </div>
              )}
            </div>
          )}
          {part === 'pattern' && (
            <div className="lb-pats">
              {PATTERNS.map((p) => (
                <button key={p} type="button" className={`lb-pat ${pattern === p ? 'on' : ''}`} onClick={() => setPattern(p)}>
                  <PatternTile p={p} a={colors[0]} b={colors[1]} />
                  <small>{PATTERN_NAME[p]}</small>
                </button>
              ))}
            </div>
          )}
          {part === 'name' && (
            <div className="lb-words">
              {[0, 1, 2].map((i) => {
                const list = NAME_WORDS[i]!;
                const turn = (d: number) => setName((n) => n.map((v, j) => (j === i ? (v + d + list.length) % list.length : v)) as [number, number, number]);
                return (
                  <div key={i} className="lb-word">
                    <button type="button" onClick={() => turn(-1)} aria-label="Previous word">
                      ‹
                    </button>
                    <b>{list[name[i]]}</b>
                    <button type="button" onClick={() => turn(1)} aria-label="Next word">
                      ›
                    </button>
                  </div>
                );
              })}
              <button type="button" className="lb-btn lb-dice" onClick={() => setName(randomName())}>
                🎲 Surprise me
              </button>
            </div>
          )}
          <div className="lb-go">
            <button
              type="button"
              className="lb-btn lb-again"
              onClick={() => {
                setStep('mix');
                setCustom(null);
              }}
            >
              ‹ Beaker
            </button>
            {mine ? (
              <button type="button" className="lb-btn lb-enter" disabled>
                Entered today ✓
              </button>
            ) : (
              <button type="button" className="lb-btn lb-enter" disabled={busy} onClick={() => void enter()}>
                Enter taste test
              </button>
            )}
          </div>
          <p className="lb-note">
            {mine ? `You can enter one candy a day. Tomorrow's beaker opens in ${left === null ? 'a while' : span(left)}.` : `The taste test closes in ${left === null ? '…' : span(left)}. The winner grows on every farm tomorrow!`}
          </p>
        </div>
      )}
    </div>
  );
};

/** Who made it: a Redditor, or Granny with her own badge. */
const By = ({ e }: { e: Invention }) => (e.house ? <span className="lb-by house">Granny Taffy</span> : <span className="lb-by">u/{e.by}</span>);

const Card = ({ e, lab, busy, vote, mine, view }: { e: Invention; lab: LabState; busy: boolean; vote: (e: Invention) => void; mine: boolean; view: (e: Invention) => void }) => {
  const voted = lab.voted.includes(e.id);
  return (
    <li className={`lb-card ${mine ? 'mine' : ''} ${voted ? 'voted' : ''}`}>
      <button type="button" className="lb-look" onClick={() => view(e)} aria-label={`Look at ${nameOf(e.recipe)}`}>
        <RecipeArt recipe={e.recipe} size={72} />
      </button>
      <b className="lb-card-name">{nameOf(e.recipe)}</b>
      <By e={e} />
      <span className="lb-votes" aria-label={`${e.votes} votes`}>
        <MenuIcon name="vote" size={18} />
        {e.votes}
      </span>
      {mine ? (
        <span className="lb-tag">Yours</span>
      ) : (
        <button type="button" className={`lb-vote ${voted ? 'on' : ''}`} disabled={busy || voted || lab.votesLeft < 1} onClick={() => vote(e)}>
          {voted ? 'Voted ✓' : 'Vote'}
        </button>
      )}
    </li>
  );
};

/** Today's Candy of the Day, across the top of the Lab. */
const Today = ({ e, view }: { e: Invention; view: (e: Invention) => void }) => (
  <button type="button" className="lb-today" onClick={() => view(e)} aria-label={`Look at today's candy, ${nameOf(e.recipe)}`}>
    <RecipeArt recipe={e.recipe} size={48} />
    <span>
      <small>Candy of the Day</small>
      <b>{nameOf(e.recipe)}</b>
      <By e={e} />
    </span>
    <i className="lb-today-eye" aria-hidden="true">
      View
    </i>
  </button>
);

/** One candy, big and turning, with its recipe: opened by tapping a candy in the taste test. */
const Viewer = ({ e, close }: { e: Invention; close: () => void }) => (
  <div className="mk-pop-wrap lb-view-wrap" onClick={close}>
    <div className="mk-pop lb-view" onClick={(ev) => ev.stopPropagation()}>
      <button type="button" className="cf-close" aria-label="Close" onClick={close}>
        ×
      </button>
      <div className="lb-view-stage">
        <Preview mix={e.recipe.mix} recipe={e.recipe} style={{ top: 0, bottom: 0 }} />
      </div>
      <b className="lb-view-name">{nameOf(e.recipe)}</b>
      <By e={e} />
      <div className="lb-recipe lb-view-recipe">
        {e.recipe.mix.map((c, k) => (
          <span key={k}>
            <small>{ROLE[k]}</small>
            {k === 2 && c !== 'special' ? FINISH_NAME[c] : CANDY[c].name}
          </span>
        ))}
      </div>
    </div>
  </div>
);

const Taste = ({ lab, left, toast, update }: { lab: LabState; left: number | null; toast: Toast; update: (s: LabState) => void }) => {
  const [busy, setBusy] = useState(false);
  const [viewing, setViewing] = useState<Invention | null>(null);
  const vote = async (e: Invention) => {
    if (!lab.canPlay) return toast('Open the game on Reddit to vote', 'bad');
    setBusy(true);
    const r = await post('vote', { id: e.id });
    setBusy(false);
    if (!r) return toast('Could not reach the Lab', 'bad');
    update(r);
    toast(r.msg, r.ok ? 'good' : 'bad');
    if (r.ok) sfx('tap');
  };
  return (
    <div className="lb-taste">
      {lab.cotd && <Today e={lab.cotd} view={setViewing} />}
      <div className="lb-taste-h">
        <span className="lb-pill">
          <MenuIcon name="vote" size={20} />
          {lab.votesLeft} of {VOTES_PER_DAY} votes left
        </span>
        <span className="lb-pill clock">Closes in {left === null ? '…' : span(left)}</span>
      </div>
      <ul className="lb-cards">
        {lab.entries.map((e) => (
          <Card key={e.id} e={e} lab={lab} busy={busy} vote={(x) => void vote(x)} mine={e.id === lab.mine} view={setViewing} />
        ))}
      </ul>
      <p className="lb-note">Most votes at 7 pm Eastern wins, and becomes tomorrow's Candy of the Day on every farm.</p>
      {viewing && <Viewer e={viewing} close={() => setViewing(null)} />}
    </div>
  );
};


export const Lab = ({ farm, close, toast, onState }: { farm: Farm; close: () => void; toast: Toast; onState: (s: LabState) => void }) => {
  const [lab, setLab] = useState<LabState | null>(null);
  const [tab, setTab] = useState<Tab>('make');
  const [leaving, setLeaving] = useState(false);
  const leave = () => {
    if (leaving) return;
    setLeaving(true);
    window.setTimeout(close, 240);
  };
  const update = (s: LabState) => {
    const at = { ...s, at: Date.now() };
    setLab(at);
    onState(at);
  };
  const loaded = useEffectEvent((s: LabState | null) => {
    if (s) update(s);
    else toast('Could not reach the Lab', 'bad');
  });
  useEffect(() => {
    void fetchLab().then(loaded);
  }, []);
  const left = useLeft(lab);
  // When the taste test closes while the Lab is open, the new day is loaded.
  const closed = left === 0;
  useEffect(() => {
    if (!closed) return;
    const id = window.setTimeout(() => void fetchLab().then(loaded), 1500);
    return () => window.clearTimeout(id);
  }, [closed]);

  return (
    <div className={`mk lb tab-${tab} ${leaving ? 'leaving' : ''}`} role="dialog" aria-label="Candy Lab">
      <div className="lb-bubbles" aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
        <i />
      </div>
      <header className="mk-top">
        <button type="button" className="mk-back" onClick={leave} aria-label="Back to my farm">
          <i aria-hidden="true">‹</i> My farm
        </button>
        <h2 className="mk-title">
          <span>{tab === 'make' ? 'Candy Lab' : 'Taste test'}</span>
        </h2>
        <div className="cf-coins">
          <Coin size={20} />
          <b>{farm.coins}</b>
        </div>
      </header>

      <div className="mk-body">
        {!lab && <div className="lb-wait">Warming up the Lab…</div>}
        {lab && (
          <>
            <div className={`mk-pane ${tab === 'make' ? 'on' : ''}`} aria-hidden={tab !== 'make'}>
              <Make
                lab={lab}
                left={left}
                toast={toast}
                entered={(op) => {
                  update(op);
                  setTab('taste');
                }}
              />
            </div>
            <div className={`mk-pane lb-scroll ${tab === 'taste' ? 'on' : ''}`} aria-hidden={tab !== 'taste'}>
              <Taste lab={lab} left={left} toast={toast} update={update} />
            </div>
          </>
        )}
      </div>

      <nav className="mk-tabs lb-tabs" aria-label="Candy Lab">
        <button type="button" className={`mk-tab ${tab === 'make' ? 'on' : ''}`} aria-pressed={tab === 'make'} onClick={() => setTab('make')}>
          <MenuIcon name="lab" size={36} />
          <b>Make</b>
        </button>
        <button type="button" className={`mk-tab ${tab === 'taste' ? 'on' : ''}`} aria-pressed={tab === 'taste'} onClick={() => setTab('taste')}>
          <MenuIcon name="vote" size={36} />
          <b>Taste test</b>
          {lab && lab.votesLeft > 0 && tab !== 'taste' && <i className="cf-badge">{lab.votesLeft}</i>}
        </button>
      </nav>
    </div>
  );
};
