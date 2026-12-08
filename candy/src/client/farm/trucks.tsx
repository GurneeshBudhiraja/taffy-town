// The loading bay: trucks park along the road at the bottom of the screen, each with its order on
// a tag. Tapping a truck opens its checklist, where one button loads it.
import { useEffect, useRef, useState } from 'react';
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
}: {
  farm: Farm;
  now: number;
  onOpen: (id: number) => void;
  listen?: Listen;
  /** Granny is out in the corner: fewer vans fit. */
  guide?: boolean;
}) => {
  const leaving = useLeaving(farm.trucks, listen);
  const [width, setWidth] = useState(() => window.innerWidth);
  useEffect(() => {
    const on = () => setWidth(window.innerWidth);
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  const room = width > 0 ? fits(guide) : 1;
  const gate = truckRules(level(farm)).gate;
  const next = farm.trucks.length < gate && !farm.rush ? farm.nextTruckAt - now : null;
  const shown = farm.trucks.slice(0, room);
  const more = farm.trucks.length - shown.length;
  const all = [...shown.map((t) => ({ t, off: null as Leaving | null })), ...leaving.map((x) => ({ t: x.t, off: x }))].sort((a, b) => a.t.id - b.t.id);

  return (
    <div className="cf-bay">
      <div className="cf-road" aria-hidden="true" />
      <div className="cf-lot">
        {all.map(({ t, off }) => {
          const ready = !off && canFill(farm, t);
          const pct = Math.max(0, t.wait / t.waitMax);
          return (
            <button
              key={t.id}
              type="button"
              className={`cf-slot ${ready ? 'ready' : ''} ${!off && pct < 0.25 ? 'hurry' : ''} ${off ? 'off' : ''} ${off?.loaded ? 'loaded' : ''}`}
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
                  <span className="cf-tag-pay">{ready ? 'Load' : <><Coin size={12} /> {t.pay + tipFor(t)}</>}</span>
                  <i className="cf-patience">
                    <b style={{ width: `${pct * 100}%` }} />
                  </i>
                </span>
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
          <button type="button" className="cf-more" onClick={() => onOpen(farm.trucks[shown.length]!.id)}>
            +{more} waiting
          </button>
        )}
      </div>
      {next !== null && next >= 1000 && <span className="cf-next-truck">Next van {span(next)}</span>}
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
