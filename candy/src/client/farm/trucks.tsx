// The loading bay: trucks park along the road at the bottom of the screen, each with its order on
// a tag. Tapping a truck opens its checklist, where one button loads it.
import { useCallback, useEffect, useRef, useState } from 'react';
import { CANDY, truckRules, type CandyId } from '../../shared/farm/candies';
import { canFill, have, level, tipFor, type Farm, type FarmEvent, type Truck } from '../../shared/farm/rules';
import { CandyArt, Coin } from './art';
import crateUrl from './img/crate.webp';
import butterUrl from './img/truck-butter.webp';
import mintUrl from './img/truck-mint.webp';
import roseUrl from './img/truck-rose.webp';
import skyUrl from './img/truck-sky.webp';
import { store } from './store';
import { count, secs, span } from './util';

const PAINTS = [
  { name: 'Rose', url: roseUrl },
  { name: 'Mint', url: mintUrl },
  { name: 'Butter', url: butterUrl },
  { name: 'Sky', url: skyUrl },
] as const;
const paint = (id: number) => PAINTS[id % PAINTS.length]!;

// The van and crate pictures are fetched as the game opens, so a van never drives in before its picture has arrived.
if (typeof Image !== 'undefined') for (const url of [...PAINTS.map((p) => p.url), crateUrl]) new Image().src = url;
export const truckName = (id: number): string => `${paint(id).name} van`;

type Leaving = { t: Truck; loaded: boolean; coins: number };
type Listen = (fn: (evs: FarmEvent[]) => void) => () => void;

/** A small van picture for counters (the Daily Rush's trucks-filled pill). */
export const VanIcon = ({ size = 34 }: { size?: number }) => <img src={roseUrl} width={size} height={Math.round(size * 0.65)} alt="" draggable={false} />;

/** How a waiting van feels, from how much of its patience is left. */
type Mood = 'happy' | 'meh' | 'cross' | 'angry';
type Feel = Mood | 'love' | 'down';
const moodOf = (left: number): Mood => (left > 0.6 ? 'happy' : left > 0.35 ? 'meh' : left > 0.15 ? 'cross' : 'angry');
const FACE: Record<Mood, string> = { happy: '#8fe36a', meh: '#ffd84d', cross: '#ffa64a', angry: '#f2594b' };

/** A little round face for a mood, a heart for a loaded van, a thumbs-down for one that gave up. */
const Face = ({ f, size = 24 }: { f: Feel; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
    {f === 'love' ? (
      <path d="M12 21C5 15.8 2.2 12.3 2.2 8.6a4.8 4.8 0 0 1 9.8-1.3 4.8 4.8 0 0 1 9.8 1.3c0 3.7-2.8 7.2-9.8 12.4z" fill="#ff5a79" stroke="#2b1608" strokeWidth="2" strokeLinejoin="round" />
    ) : f === 'down' ? (
      <>
        <circle cx="12" cy="12" r="10.5" fill="#f2594b" stroke="#2b1608" strokeWidth="2" />
        <path d="M7 6.5h6.5a1.5 1.5 0 0 1 1.4 1l1.5 4a1.5 1.5 0 0 1-1.4 2h-3l.5 2.6a1.3 1.3 0 0 1-2.4.9L7 13.5zM17.2 6.5h1.6v7h-1.6z" fill="#fff" stroke="#2b1608" strokeWidth="1.2" strokeLinejoin="round" />
      </>
    ) : (
      <>
        <circle cx="12" cy="12" r="10.5" fill={FACE[f]} stroke="#2b1608" strokeWidth="2" />
        <circle cx="8.4" cy="10.6" r="1.5" fill="#2b1608" />
        <circle cx="15.6" cy="10.6" r="1.5" fill="#2b1608" />
        {(f === 'cross' || f === 'angry') && <path d={f === 'angry' ? 'M5.5 6.5l4.5 2.3M18.5 6.5L14 8.8' : 'M6 7.8l4 1.2M18 7.8l-4 1.2'} stroke="#2b1608" strokeWidth="1.8" strokeLinecap="round" />}
        <path d={f === 'happy' ? 'M7.5 14q4.5 4.5 9 0' : f === 'meh' ? 'M8 15.5h8' : f === 'cross' ? 'M8 16.5q4-2.6 8 0' : 'M7.5 17.5q4.5-4.2 9 0'} fill="none" stroke="#2b1608" strokeWidth="1.9" strokeLinecap="round" />
      </>
    )}
  </svg>
);

// How often a van in each mood lets a face float up (ms); a happy van only says hello once.
const PACE: Record<Mood, number> = { happy: 0, meh: 4500, cross: 2600, angry: 1200 };

/** Faces that pop out of a van and drift up and away: its mood while it waits, hearts or thumbs-down as it leaves. */
const Feels = ({ mood, burst }: { mood: Mood | null; burst: 'love' | 'down' | null }) => {
  const [list, setList] = useState<{ id: number; f: Feel; x: number }[]>([]);
  const seq = useRef(0);
  const emit = useCallback((f: Feel) => {
    const id = seq.current++;
    setList((l) => [...l.slice(-5), { id, f, x: Math.round(Math.random() * 30 - 6) }]);
    window.setTimeout(() => setList((l) => l.filter((x) => x.id !== id)), 2000);
  }, []);
  useEffect(() => {
    if (!mood) return;
    const first = window.setTimeout(() => emit(mood), mood === 'happy' ? 1000 : 150);
    const every = PACE[mood] ? window.setInterval(() => emit(mood), PACE[mood]) : 0;
    return () => {
      window.clearTimeout(first);
      if (every) window.clearInterval(every);
    };
  }, [mood, emit]);
  useEffect(() => {
    if (!burst) return;
    const ids = [0, 170, 340].map((d) => window.setTimeout(() => emit(burst), d));
    return () => ids.forEach((id) => window.clearTimeout(id));
  }, [burst, emit]);
  return (
    <span className="cf-feels" aria-hidden="true">
      {list.map((x) => (
        <i key={x.id} style={{ ['--x' as string]: `${x.x}px` }}>
          <Face f={x.f} size={26} />
        </i>
      ))}
    </span>
  );
};

/** Trucks that just drove off stay on screen for a moment so they can leave properly. */
const useLeaving = (trucks: Truck[], listen: Listen): Leaving[] => {
  const [leaving, setLeaving] = useState<Leaving[]>([]);
  const prev = useRef<Truck[]>(trucks);
  const paid = useRef(new Map<number, number>());
  useEffect(
    () =>
      listen((evs) => {
        for (const e of evs) if (e.e === 'delivered') paid.current.set(e.id, e.coins);
        setLeaving((l) => l.map((x) => (paid.current.has(x.t.id) ? { ...x, loaded: true, coins: paid.current.get(x.t.id)! } : x)));
      }),
    [listen],
  );
  useEffect(() => {
    const ids = new Set(trucks.map((t) => t.id));
    const gone = prev.current.filter((t) => !ids.has(t.id));
    prev.current = trucks;
    if (!gone.length) return;
    setLeaving((l) => [...l, ...gone.map((t) => ({ t, loaded: paid.current.has(t.id), coins: paid.current.get(t.id) ?? 0 }))]);
    const done = new Set(gone.map((t) => t.id));
    window.setTimeout(() => setLeaving((l) => l.filter((x) => !done.has(x.t.id))), 1500);
  }, [trucks]);
  return leaving;
};

// How many vans fit side by side (on narrow screens the next-truck note moves above the road).
const fits = (guide: boolean) => {
  const w = window.innerWidth;
  // A short window has smaller vans (see the short-window layout in farm.css).
  if (window.innerHeight < 480 && w >= 520) return Math.max(1, Math.floor((w - (guide ? 230 : 130)) / 108));
  // Granny takes the left corner while she is talking (see .cf.guide-on .cf-lot).
  return w < 560 ? Math.max(1, Math.floor((w - (guide ? 148 : 24)) / 124)) : Math.max(1, Math.floor((w - (guide ? 328 : 140)) / 158));
};

const listenMain: Listen = (fn) => store.onEvents(fn);

export const Bay = ({
  farm,
  now,
  onOpen,
  listen = listenMain,
  guide = false,
  nudge = false,
}: {
  farm: Farm;
  now: number;
  onOpen: (id: number) => void;
  listen?: Listen;
  /** Granny is out in the corner: fewer vans fit. */
  guide?: boolean;
  /** A first-time player has a van ready: a hand taps on it. */
  nudge?: boolean;
}) => {
  const leaving = useLeaving(farm.trucks, listen);
  // The window's size (a short window has smaller vans, so its height matters too).
  const [size, setSize] = useState(() => `${window.innerWidth}x${window.innerHeight}`);
  useEffect(() => {
    const on = () => setSize(`${window.innerWidth}x${window.innerHeight}`);
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  const room = size ? fits(guide) : 1;
  const gate = truckRules(level(farm)).gate;
  const next = farm.trucks.length < gate && !farm.rush ? farm.nextTruckAt - now : null;
  // When more vans wait than fit on screen, the ones on show are the ones that matter now: any that
  // can be loaded, then those closest to giving up. They keep their arrival order on the road.
  const urgent = (t: Truck) => (canFill(farm, t) ? -1 : t.wait / t.waitMax);
  const shown = farm.trucks.length <= room ? farm.trucks : [...farm.trucks].sort((a, b) => urgent(a) - urgent(b) || a.id - b.id).slice(0, room);
  const hidden = farm.trucks.filter((t) => !shown.includes(t));
  const more = hidden.length;
  const moreReady = hidden.some((t) => canFill(farm, t));
  const firstReady = shown.find((t) => canFill(farm, t))?.id ?? -1;
  const all = [...shown.map((t) => ({ t, off: null as Leaving | null })), ...leaving.map((x) => ({ t: x.t, off: x }))].sort((a, b) => a.t.id - b.t.id);

  return (
    <div className="cf-bay">
      <div className="cf-road" aria-hidden="true" />
      <div className="cf-lot">
        {all.map(({ t, off }) => {
          const ready = !off && canFill(farm, t);
          const pct = Math.max(0, t.wait / t.waitMax);
          const mood = off ? null : moodOf(pct);
          return (
            <button
              key={t.id}
              type="button"
              className={`cf-slot ${ready ? 'ready' : ''} ${!off && pct < 0.25 ? 'hurry' : ''} ${off ? 'off' : ''} ${off?.loaded ? 'loaded' : ''} ${mood ? `m-${mood}` : ''}`}
              disabled={!!off}
              onClick={() => onOpen(t.id)}
              aria-label={`${truckName(t.id)}: ${t.items.map((it) => count(it.q, CANDY[it.c].name, true)).join(', ')}`}
            >
              {off?.loaded ? (
                <span className="cf-paid">
                  +{off.coins} <Coin size={16} />
                </span>
              ) : (
                <span className="cf-tag">
                  <span className="cf-tag-items">
                    {t.items.map((it) => {
                      const h = Math.min(have(farm, it.c), it.q);
                      return (
                        <span key={it.c} className={h >= it.q ? 'got' : ''}>
                          <CandyArt c={it.c} size={18} />
                          {h}/{it.q}
                        </span>
                      );
                    })}
                  </span>
                  <span className="cf-tag-pay">{ready ? 'Load' : <><Coin size={13} /> {t.pay + tipFor(t)}</>}</span>
                  <i className="cf-patience">
                    <b style={{ width: `${pct * 100}%` }} />
                  </i>
                  {mood && (
                    <i className="cf-mood">
                      <Face f={mood} size={24} />
                    </i>
                  )}
                </span>
              )}
              <Feels mood={mood} burst={off ? (off.loaded ? 'love' : t.wait <= 1.5 ? 'down' : null) : null} />
              {nudge && ready && t.id === firstReady && (
                <i className="cf-tap" aria-hidden="true">
                  <svg viewBox="0 0 40 48" width="34" height="41">
                    <path d="M16 4c2.600 0 4 1.900 4 4.400V20l9.800 2.200c3 .7 5.200 3.300 5.200 6.400v5.600c0 5.500-4.500 10-10 10h-5.800c-3.500 0-6.700-1.800-8.500-4.800L5.200 31.200c-1.200-2-.5-4.600 1.500-5.700 1.800-1 4-.5 5.100 1.200l.2.400V8.400C12 5.900 13.400 4 16 4z" fill="#fff" stroke="#2e1c10" strokeWidth="3" strokeLinejoin="round" />
                  </svg>
                </i>
              )}
              <span className="cf-van">
                <img src={paint(t.id).url} alt="" draggable={false} />
                {off?.loaded && (
                  <span className="cf-crates">
                    <img src={crateUrl} alt="" />
                    <img src={crateUrl} alt="" />
                    <img src={crateUrl} alt="" />
                  </span>
                )}
              </span>
            </button>
          );
        })}
        {more > 0 && (
          <button type="button" className={`cf-more ${moreReady ? 'ready' : ''}`} onClick={() => onOpen((hidden.find((t) => canFill(farm, t)) ?? hidden[0]!).id)}>
            <b>+{more}</b> {more === 1 ? 'van' : 'vans'}
          </button>
        )}
      </div>
      {/* With vans already queueing off screen (the +N chip), the countdown to the next one is left out: it would sit on the chip. */}
      {next !== null && next >= 1000 && more === 0 && <span className="cf-next-truck">Next van {span(next)}</span>}
    </div>
  );
};

/** One truck's order as a checklist, with the button that loads it. */
export const TruckSheet = ({
  farm,
  id,
  close,
  shop,
  show,
}: {
  farm: Farm;
  id: number;
  close: () => void;
  shop: (c: CandyId) => void;
  show: (id: number) => void;
}) => {
  const t = farm.trucks.find((x) => x.id === id);
  if (!t)
    return (
      <>
        <h2>The van has gone</h2>
        <p className="cf-sub">It drove off. Another one will pull up soon.</p>
        <button type="button" className="cf-wide" onClick={close}>
          Back to the farm
        </button>
      </>
    );
  const k = farm.trucks.indexOf(t);
  const many = farm.trucks.length > 1;
  const ok = canFill(farm, t);
  const tip = tipFor(t);
  const left = t.wait / t.waitMax;
  const short = t.items.map((it) => ({ c: it.c, n: it.q - have(farm, it.c) })).filter((x) => x.n > 0);
  return (
    <>
      {/* The van with its clock; with more than one van waiting, arrows either side step through them. */}
      <div className="vn-top cf-pager">
        {many && (
          <button type="button" aria-label="Previous van" disabled={k === 0} onClick={() => show(farm.trucks[k - 1]!.id)}>
            ‹
          </button>
        )}
        <div className="vn-van">
          <img src={paint(t.id).url} alt="" />
          <span className={`vn-time ${left < 0.25 ? 'hurry' : ''}`} aria-label={`Leaves in ${span(t.wait * 1000)}`}>
            <i>
              <u style={{ width: `${Math.max(4, left * 100)}%` }} />
            </i>
            <b className="ol">{span(t.wait * 1000)}</b>
          </span>
        </div>
        {many && (
          <button type="button" aria-label="Next van" disabled={k === farm.trucks.length - 1} onClick={() => show(farm.trucks[k + 1]!.id)}>
            ›
          </button>
        )}
      </div>
      {many && (
        <div className="vn-dots" aria-label={`Van ${k + 1} of ${farm.trucks.length}`}>
          {farm.trucks.map((x, j) => (
            <i key={x.id} className={j === k ? 'on' : ''} />
          ))}
        </div>
      )}
      {/* The trade as a picture: the candy it wants, an arrow, the coins it pays. */}
      <div className="vn-trade">
        <div className="vn-wants">
          {t.items.map((it) => {
            const h = have(farm, it.c);
            const done = h >= it.q;
            return (
              <div key={it.c} className={`vn-slot ${done ? 'done' : 'short'}`} aria-label={`${count(it.q, CANDY[it.c].name)}, you have ${h}`}>
                <CandyArt c={it.c} size={46} />
                <b className="ol">
                  {Math.min(h, it.q)}/{it.q}
                </b>
                {done ? (
                  <i className="vn-ok">✓</i>
                ) : (
                  <button type="button" className="cf-buy alt" onClick={() => shop(it.c)}>
                    Buy {it.q - h}
                  </button>
                )}
              </div>
            );
          })}
        </div>
        <svg className="vn-arrow" viewBox="0 0 34 30" width="34" height="30" aria-hidden="true">
          <path d="M3 10.5h14V3.5L31 15 17 26.5v-7H3z" fill="#ffd23f" stroke="#5a3703" strokeWidth="3" strokeLinejoin="round" />
        </svg>
        <div className="vn-pay" aria-label={`Pays ${t.pay + tip} coins`}>
          <Coin size={46} />
          <b className="ol">{t.pay + tip}</b>
          {tip > 0 && <i className="vn-bonus">+{tip} fast</i>}
        </div>
      </div>
      <button
        type="button"
        className="cf-wide cf-primary vn-load"
        disabled={!ok}
        onClick={() => {
          store.act({ t: 'deliver', id: t.id });
          close();
        }}
      >
        {ok ? (
          <>
            Load <Coin size={18} /> {t.pay + tip}
          </>
        ) : (
          <>
            Need
            {short.map((x) => (
              <span key={x.c}>
                {x.n} <CandyArt c={x.c} size={22} />
              </span>
            ))}
          </>
        )}
      </button>
      <button
        type="button"
        className="cf-textbtn"
        onClick={() => {
          store.act({ t: 'dismiss', id: t.id });
          close();
        }}
      >
        Skip
      </button>
    </>
  );
};
