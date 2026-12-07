// The market: a farmers'-market street. Your own tent is in front, with four baskets on the counter
// and Granny Taffy minding it; shoppers stroll along the path behind. Underneath, a short row of
// other stalls picked for you (sellers of what your vans need first, never the whole town), the
// Candy Co-op, and a few farms you can visit.
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import './market.css';
import { CANDY, CANDIES, type CandyId } from '../../shared/farm/candies';
import { HOUSE_NAME, priceBand, todayPrice, type Listing } from '../../shared/farm/market';
import { have, type Farm } from '../../shared/farm/rules';
import type { MyStall, Street, StreetStall } from '../../shared/farm/api';
import { api } from '../lib/platform';
import { CandyArt, Coin, Drop, MenuIcon } from './art';
import { sfx } from './sound';
import { store } from './store';
import bgUrl from './img/market/market-bg.webp';
import backUrl from './img/market/stall-back.webp';
import frontUrl from './img/market/stall-front.webp';
import basketUrl from './img/market/basket.webp';
import granny from './img/granny-talk.webp';
import grannyCheer from './img/granny-cheer.webp';
import s0 from './img/market/shopper-0.webp';
import s1 from './img/market/shopper-1.webp';
import s2 from './img/market/shopper-2.webp';
import s3 from './img/market/shopper-3.webp';

const SHOPPERS = [s0, s1, s2, s3];
/** Where the four baskets sit on the counter, as fractions of the tent picture (from tools/models/market.py). */
const SLOT_X = [0.1933, 0.3978, 0.6022, 0.8067];
const BASKETS = 4;
type Neighbour = { name: string; thirsty: number; house?: boolean };
type Toast = (t: string, tone?: 'good' | 'bad') => void;
type Pick = { who: 'me'; slot: number; l: Listing | null } | { who: 'them'; l: Listing; seller: string };

/** A little mound of candy for a basket: up to six pieces, bottom row first. */
const PILE: [number, number][] = [
  [-0.42, 0],
  [0.42, 0],
  [0, -0.06],
  [-0.2, -0.36],
  [0.22, -0.34],
  [0.01, -0.66],
];

const Basket = ({ l, onTap, delay, mine }: { l: Listing | null; onTap: () => void; delay: number; mine: boolean }) => {
  const n = l ? Math.min(6, l.q) : 0;
  // Someone else's empty basket is only a basket: nothing to tap.
  if (!l && !mine)
    return (
      <span className="mk-basket empty off" style={{ animationDelay: `${delay}ms` }}>
        <img src={basketUrl} alt="" draggable={false} />
      </span>
    );
  return (
    <button type="button" className={`mk-basket ${l ? (l.q > 0 ? 'full' : 'sold') : 'empty'}`} style={{ animationDelay: `${delay}ms` }} onClick={onTap} aria-label={l ? undefined : 'Put candy in this basket'}>
      <span className="mk-pile" aria-hidden="true">
        {l &&
          PILE.slice(0, n).map(([x, y], k) => (
            <span key={k} style={{ left: `${50 + x * 50}%`, bottom: `${y * -50}%`, animationDelay: `${delay + 120 + k * 60}ms` }}>
              <CandyArt c={l.c} size={40} />
            </span>
          ))}
      </span>
      <img src={basketUrl} alt="" draggable={false} />
      {l ? (
        l.q > 0 ? (
          <>
            <i className="mk-left">×{l.q}</i>
            <span className="mk-tag">
              <Coin size={16} />
              <b className="ol">{l.price}</b>
            </span>
          </>
        ) : (
          <span className="mk-tag sold">
            <b className="ol">Sold!</b>
          </span>
        )
      ) : (
        <span className="mk-plus" aria-hidden="true">
          +
        </span>
      )}
    </button>
  );
};

/** The Market screen, over the farm. */
export const Market = ({ farm, close, visit, toast }: { farm: Farm; close: () => void; visit: (name: string) => void; toast: Toast }) => {
  const [mine, setMine] = useState<Listing[] | null>(null);
  const [street, setStreet] = useState<StreetStall[] | null>(null);
  const [farms, setFarms] = useState<Neighbour[]>([]);
  const [at, setAt] = useState<string | null>(null); // whose tent is in front; null = yours
  const [pick, setPick] = useState<Pick | null>(null);
  const [busy, setBusy] = useState(false);
  const [cheer, setCheer] = useState(false);
  const offline = store.offline && !store.demo;

  const loadMine = useCallback(
    () =>
      fetch('/api/market/mine')
        .then((res) => (res.ok ? (res.json() as Promise<MyStall>) : { listings: [] }))
        .then((d) => setMine(d.listings))
        .catch(() => setMine([])),
    [],
  );
  const loadStreet = useCallback(
    () =>
      fetch('/api/market/street')
        .then((res) => (res.ok ? (res.json() as Promise<Street>) : { stalls: [] }))
        .then((d) => setStreet(d.stalls))
        .catch(() => setStreet([])),
    [],
  );
  useEffect(() => {
    if (offline) return;
    void loadMine();
    void loadStreet();
    api<{ farmers: Neighbour[] }>('/api/farm/town')
      .then((r) => setFarms(r.farmers))
      .catch(() => setFarms([]));
  }, [offline, loadMine, loadStreet]);

  const front = at === null ? null : (street ?? []).find((s) => s.name === at) ?? null;
  const listings = at === null ? (mine ?? []) : (front?.listings ?? []);
  const thirsty = (name: string) => farms.find((f) => f.name === name)?.thirsty ?? 0;
  // Farms with no stall today, so a neighbour without candy can still be visited (Granny's first).
  const onlyFarms = farms.filter((f) => !(street ?? []).some((s) => s.name === f.name)).slice(0, 5);

  const put = async (c: CandyId, q: number, price: number) => {
    setBusy(true);
    const r = await store.market('sell', { c, q, price });
    setBusy(false);
    if (!r) return toast('Could not reach the market', 'bad');
    if (!r.ok) return toast(r.msg, 'bad');
    sfx('coins');
    setPick(null);
    setCheer(true);
    window.setTimeout(() => setCheer(false), 1400);
    void loadMine();
  };
  const takeBack = async (l: Listing) => {
    setBusy(true);
    const r = await store.market('unlist', { id: l.id });
    setBusy(false);
    if (r) toast(r.msg, r.ok ? 'good' : 'bad');
    setPick(null);
    void loadMine();
  };
  const buy = async (l: Listing, q: number) => {
    setBusy(true);
    const r = await store.market('buy', { id: l.id, q });
    setBusy(false);
    if (!r) return toast('Could not reach the market', 'bad');
    toast(r.msg, r.ok ? 'good' : 'bad');
    if (r.ok) {
      sfx('coins');
      setPick(null);
    }
    void loadStreet();
  };

  const title = at === null ? 'Your stall' : at === HOUSE_NAME ? HOUSE_NAME : `u/${at}`;
  const house = at === HOUSE_NAME;
  // Each neighbour's tent gets its own colour (the Co-op's is green).
  const hue = at === null ? 0 : house ? 110 : 40 + ((at.charCodeAt(0) * 37 + at.length * 53) % 280);

  return (
    <div className="mk" role="dialog" aria-label="Market">
      <img className="mk-bg" src={bgUrl} alt="" draggable={false} />
      <div className="mk-walk" aria-hidden="true">
        {SHOPPERS.map((u, k) => (
          <img key={k} src={u} alt="" className={`mk-shopper s${k}`} draggable={false} />
        ))}
      </div>

      <header className="mk-top">
        <button type="button" className="mk-back" onClick={at === null ? close : () => setAt(null)}>
          ‹ {at === null ? 'Farm' : 'My stall'}
        </button>
        <h2 className="mk-title">
          <span>{title}</span>
        </h2>
        <div className="cf-coins">
          <Coin size={20} />
          <b>{farm.coins}</b>
        </div>
      </header>

      <div className="mk-stage">
        <div key={at ?? 'me'} className="mk-tent">
          <img className="mk-layer" src={backUrl} alt="" draggable={false} style={{ filter: hue ? `hue-rotate(${hue}deg)` : undefined }} />
          {at === null && <img className={`mk-keeper ${cheer ? 'cheer' : ''}`} src={cheer ? grannyCheer : granny} alt="Granny Taffy minds your stall" draggable={false} />}
          <img className="mk-layer" src={frontUrl} alt="" draggable={false} />
          <div className="mk-counter">
            {SLOT_X.map((x, k) => {
              const l = listings[k] ?? null;
              return (
                <span key={k} className="mk-slot" style={{ left: `${x * 100}%` }}>
                  <Basket
                    l={l}
                    delay={250 + k * 90}
                    mine={at === null}
                    onTap={() => {
                      if (offline) return toast('Open the game on Reddit to trade', 'bad');
                      if (at === null) setPick({ who: 'me', slot: k, l });
                      else if (l) setPick({ who: 'them', l, seller: at });
                    }}
                  />
                </span>
              );
            })}
          </div>
          <Board farm={farm} mine={at === null} empty={listings.every((l) => l.q < 1)} />
        </div>
        {at !== null && !house && (
          <button type="button" className="mk-visit" onClick={() => visit(at)}>
            <MenuIcon name="town" size={26} /> Visit farm
            {thirsty(at) > 0 && (
              <span className="mk-drops">
                <Drop size={13} />
                {thirsty(at)}
              </span>
            )}
          </button>
        )}
      </div>

      <nav className="mk-row" aria-label="Other stalls">
        <button type="button" className={`mk-card stall mine ${at === null ? 'on' : ''}`} onClick={() => setAt(null)}>
          <span className="mk-card-goods">
            <MenuIcon name="stall" size={34} />
          </span>
          <b>Mine</b>
        </button>
        {(street ?? []).map((s) => (
          <button key={s.name} type="button" className={`mk-card stall ${at === s.name ? 'on' : ''} ${s.house ? 'house' : ''}`} style={{ ['--hue' as string]: `${s.house ? 110 : 40 + ((s.name.charCodeAt(0) * 37 + s.name.length * 53) % 280)}deg` }} onClick={() => setAt(s.name)}>
            <span className="mk-card-goods">
              {s.listings.slice(0, 3).map((l) => (
                <CandyArt key={l.id} c={l.c} size={28} />
              ))}
            </span>
            <b>{s.house ? 'Co-op' : s.name}</b>
            {thirsty(s.name) > 0 && (
              <span className="mk-drops">
                <Drop size={11} />
              </span>
            )}
          </button>
        ))}
        {onlyFarms.length > 0 && <i className="mk-sep" aria-hidden="true" />}
        {onlyFarms.map((f) => (
          <button key={f.name} type="button" className="mk-card farm" onClick={() => visit(f.name)} aria-label={`Visit ${f.house ? 'Granny' : f.name}'s farm`}>
            <MenuIcon name="town" size={34} />
            <b>{f.house ? 'Granny' : f.name}</b>
            {f.thirsty > 0 && (
              <span className="mk-drops">
                <Drop size={11} />
                {f.thirsty}
              </span>
            )}
          </button>
        ))}
        {street === null && !offline && <span className="mk-loading">Opening the market…</span>}
      </nav>

      {pick && (
        <div className="mk-pop-wrap" onClick={() => setPick(null)}>
          <div className="mk-pop" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="cf-close" aria-label="Close" onClick={() => setPick(null)}>
              ×
            </button>
            {pick.who === 'me' && !pick.l && <Fill farm={farm} busy={busy} put={put} />}
            {pick.who === 'me' && pick.l && <Mine l={pick.l} busy={busy} takeBack={takeBack} />}
            {pick.who === 'them' && <Theirs farm={farm} l={pick.l} busy={busy} buy={buy} />}
          </div>
        </div>
      )}
    </div>
  );
};

/**
 * The chalkboard on the counter front. On your own stall: what it took today, or how it works when
 * nothing has sold yet. On someone else's: how to buy.
 */
const Board = ({ farm, mine, empty }: { farm: Farm; mine: boolean; empty: boolean }) => {
  const since = store.now() - 24 * 3600 * 1000;
  const today = farm.sales.filter((x) => x.at > since);
  const coins = today.reduce((n, x) => n + x.coins, 0);
  return (
    <div className="mk-board">
      {!mine ? (
        <span>{empty ? 'Sold out today' : 'Tap a basket to buy'}</span>
      ) : today.length ? (
        <>
          <small>Sold today</small>
          <b>
            <Coin size={18} /> {coins}
          </b>
        </>
      ) : (
        <span>{empty ? 'Fill a basket to start selling' : 'Sells while you farm'}</span>
      )}
    </div>
  );
};

/** Fill an empty basket: pick a candy from the pantry, how many, and the price. */
const Fill = ({ farm, busy, put }: { farm: Farm; busy: boolean; put: (c: CandyId, q: number, price: number) => void }) => {
  const stocked = CANDIES.filter((k) => (farm.pantry[k.id] ?? 0) > 0);
  const [c, setC] = useState<CandyId | null>(stocked[0]?.id ?? null);
  const max = c ? (farm.pantry[c] ?? 0) : 0;
  const [q, setQ] = useState(Math.min(max, 5));
  const [price, setPrice] = useState(c ? todayPrice(farm.mult, c) : 0);
  if (!stocked.length)
    return (
      <div className="mk-none">
        <MenuIcon name="pantry" size={64} />
        <b>Your pantry is empty</b>
        <small>Pick candy, then tap Store</small>
      </div>
    );
  const [lo, hi] = c ? priceBand(farm.mult, c) : [1, 1];
  return (
    <>
      <h3 className="mk-h">Fill a basket</h3>
      <div className="mk-pick">
        {stocked.map((k) => (
          <button
            key={k.id}
            type="button"
            className={c === k.id ? 'on' : ''}
            onClick={() => {
              setC(k.id);
              setQ(Math.min(farm.pantry[k.id] ?? 0, 5));
              setPrice(todayPrice(farm.mult, k.id));
            }}
            aria-label={k.name}
          >
            <CandyArt c={k.id} size={44} />
            <i>{farm.pantry[k.id]}</i>
          </button>
        ))}
      </div>
      {c && (
        <div className="mk-dials">
          <Dial label="How many" value={<b>{q}</b>} less={() => setQ((n) => Math.max(1, n - 1))} more={() => setQ((n) => Math.min(max, n + 1))} />
          <Dial
            label="Each"
            value={
              <b>
                <Coin size={16} /> {price}
              </b>
            }
            less={() => setPrice((p) => Math.max(lo, p - 1))}
            more={() => setPrice((p) => Math.min(hi, p + 1))}
          />
        </div>
      )}
      <button type="button" className="cf-wide cf-primary" disabled={!c || busy || q < 1 || q > max} onClick={() => c && put(c, q, price)}>
        Put out · <Coin size={16} /> {q * price}
      </button>
    </>
  );
};

const Dial = ({ label, value, less, more }: { label: string; value: ReactNode; less: () => void; more: () => void }) => (
  <div className="mk-dial">
    <small>{label}</small>
    <div>
      <button type="button" onClick={less} aria-label={`${label}: less`}>
        −
      </button>
      {value}
      <button type="button" onClick={more} aria-label={`${label}: more`}>
        +
      </button>
    </div>
  </div>
);

const Mine = ({ l, busy, takeBack }: { l: Listing; busy: boolean; takeBack: (l: Listing) => void }) => (
  <div className="mk-one">
    <CandyArt c={l.c} size={72} />
    <b>{l.q > 0 ? `${l.q} ${CANDY[l.c].name.toLowerCase()} left` : 'All sold!'}</b>
    {l.q > 0 && (
      <span className="mk-price">
        <Coin size={16} /> {l.price} each
      </span>
    )}
    <button type="button" className="cf-wide" disabled={busy} onClick={() => takeBack(l)}>
      {l.q > 0 ? 'Take back' : 'Empty the basket'}
    </button>
  </div>
);

const Theirs = ({ farm, l, busy, buy }: { farm: Farm; l: Listing; busy: boolean; buy: (l: Listing, q: number) => void }) => {
  const need = farm.trucks.reduce((s, t) => s + (t.items.find((it) => it.c === l.c)?.q ?? 0), 0) - have(farm, l.c);
  const locked = !farm.unlocked.includes(l.c);
  const want = Math.max(1, Math.min(need, l.house ? 20 : l.q));
  return (
    <div className="mk-one">
      <CandyArt c={l.c} size={72} />
      <b>{CANDY[l.c].name}</b>
      <span className="mk-price">
        <Coin size={16} /> {l.price} each{!l.house && ` · ${l.q} left`}
      </span>
      {locked ? (
        <small>Unlock it in Seeds first</small>
      ) : (
        <div className="mk-buys">
          <button type="button" className="cf-wide" disabled={busy || farm.coins < l.price} onClick={() => buy(l, 1)}>
            Buy 1 · <Coin size={14} /> {l.price}
          </button>
          {want > 1 && (
            <button type="button" className="cf-wide cf-primary" disabled={busy || farm.coins < l.price * want} onClick={() => buy(l, want)}>
              Buy {want} for the vans · <Coin size={14} /> {l.price * want}
            </button>
          )}
        </div>
      )}
    </div>
  );
};
