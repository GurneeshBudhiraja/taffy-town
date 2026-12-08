// The market, in two tabs. My stall: your tent with four baskets on the counter and Granny Taffy minding
// it. Buy candy: pick a candy from the row across the top and
// see everyone selling it (the farmer's name, the price, a buy button), with the Candy Co-op last.
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import './market.css';
import { CANDY, CANDIES, type CandyId } from '../../shared/farm/candies';
import { HOUSE_NAME, priceBand, todayPrice, type Listing } from '../../shared/farm/market';
import { have, type Farm } from '../../shared/farm/rules';
import type { MarketList, MyStall } from '../../shared/farm/api';
import { CandyArt, Coin, Lock, MenuIcon } from './art';
import { sfx } from './sound';
import { store } from './store';
import { candyName } from './util';
import { VanIcon } from './trucks';
import bgUrl from './img/market/market-bg.webp';
import backUrl from './img/market/stall-back.webp';
import frontUrl from './img/market/stall-front.webp';
import basketUrl from './img/market/basket.webp';
import granny from './img/granny-talk.webp';
import grannyCheer from './img/granny-cheer.webp';

/** Where the four baskets sit on the counter, as fractions of the tent picture (from tools/models/market.py). */
const SLOT_X = [0.1933, 0.3978, 0.6022, 0.8067];
type Toast = (t: string, tone?: 'good' | 'bad') => void;
type Pick = { who: 'me'; slot: number; l: Listing | null };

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

/** How many more of a candy the waiting vans want than the farm has. */
const vansNeed = (farm: Farm, c: CandyId): number => Math.max(0, farm.trucks.reduce((s, t) => s + (t.items.find((it) => it.c === c)?.q ?? 0), 0) - have(farm, c));

/** The Market screen, over the farm: your own stall to sell from, and a board to buy from everyone else. */
export const Market = ({ farm, close, toast, buy = null }: { farm: Farm; close: () => void; toast: Toast; /** Open on the Buy tab at this candy. */ buy?: CandyId | null }) => {
  const [tab, setTab] = useState<'stall' | 'buy'>(buy ? 'buy' : 'stall');
  const [mine, setMine] = useState<Listing[] | null>(null);
  const [pick, setPick] = useState<Pick | null>(null);
  const [busy, setBusy] = useState(false);
  const [cheer, setCheer] = useState(false);
  const offline = store.offline && !store.demo;
  // Leaving plays the entrance backwards (the bar slides away, the stall sinks), then the farm is shown.
  const [leaving, setLeaving] = useState(false);
  const leave = () => {
    if (leaving) return;
    setLeaving(true);
    window.setTimeout(close, 240);
  };

  const loadMine = useCallback(
    () =>
      fetch('/api/market/mine')
        .then((res) => (res.ok ? (res.json() as Promise<MyStall>) : { listings: [] }))
        .then((d) => setMine(d.listings))
        .catch(() => setMine([])),
    [],
  );
  // Fetched when the stall opens, and again whenever a sale comes in while it is open, so the baskets
  // on the counter never show candy that has already gone.
  const sold = farm.sales.length + (farm.sales[farm.sales.length - 1]?.at ?? 0);
  useEffect(() => {
    if (!offline) void loadMine();
  }, [offline, loadMine, sold]);

  const listings = mine ?? [];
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
  // A badge on the Buy tab: how many kinds of candy the waiting vans are still short of.
  const wanted = CANDIES.filter((c) => vansNeed(farm, c.id) > 0).length;

  return (
    <div className={`mk tab-${tab} ${leaving ? 'leaving' : ''}`} role="dialog" aria-label="Market">
      <img className="mk-bg" src={bgUrl} alt="" draggable={false} />
      <div className="mk-sky" aria-hidden="true">
        <i />
        <i />
        <i />
      </div>

      <header className="mk-top">
        <button type="button" className="mk-back" onClick={leave} aria-label="Back to my farm">
          <i aria-hidden="true">‹</i> My farm
        </button>
        <h2 className="mk-title">
          <span>{tab === 'stall' ? 'My stall' : 'Buy candy'}</span>
        </h2>
        <div className="cf-coins">
          <Coin size={20} />
          <b>{farm.coins}</b>
        </div>
      </header>

      {/* Both sides stay on the page (nothing is fetched or built again on a switch); the one in view fades in. */}
      <div className="mk-body">
        <div className={`mk-stage mk-pane ${tab === 'stall' ? 'on' : ''}`} aria-hidden={tab !== 'stall'}>
          <div className="mk-tent">
            <img className="mk-layer" src={backUrl} alt="" draggable={false} />
            <img className={`mk-keeper ${cheer ? 'cheer' : ''}`} src={cheer ? grannyCheer : granny} alt="Granny Taffy minds your stall" draggable={false} />
            <img className="mk-layer" src={frontUrl} alt="" draggable={false} />
            <div className="mk-counter">
              {SLOT_X.map((x, k) => {
                const l = listings[k] ?? null;
                return (
                  <span key={k} className="mk-slot" style={{ left: `${x * 100}%` }}>
                    <Basket
                      l={l}
                      delay={250 + k * 90}
                      mine
                      onTap={() => {
                        if (offline) return toast('Open the game on Reddit to trade', 'bad');
                        setPick({ who: 'me', slot: k, l });
                      }}
                    />
                  </span>
                );
              })}
            </div>
            <Board farm={farm} empty={listings.every((l) => l.q < 1)} />
          </div>
        </div>
        <div className={`mk-pane mk-pane-shop ${tab === 'buy' ? 'on' : ''}`} aria-hidden={tab !== 'buy'}>
          <Shop farm={farm} toast={toast} offline={offline} first={buy} />
        </div>
      </div>

      <nav className="mk-tabs" aria-label="Market">
        <button type="button" className={`mk-tab ${tab === 'stall' ? 'on' : ''}`} aria-pressed={tab === 'stall'} onClick={() => setTab('stall')}>
          <MenuIcon name="stall" size={36} />
          <b>My stall</b>
        </button>
        <button type="button" className={`mk-tab ${tab === 'buy' ? 'on' : ''}`} aria-pressed={tab === 'buy'} onClick={() => setTab('buy')}>
          <MenuIcon name="market" size={36} />
          <b>Buy candy</b>
          {wanted > 0 && tab !== 'buy' && <i className="cf-badge">{wanted}</i>}
        </button>
      </nav>

      {pick && (
        <div className="mk-pop-wrap" onClick={() => setPick(null)}>
          <div className="mk-pop" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="cf-close" aria-label="Close" onClick={() => setPick(null)}>
              ×
            </button>
            {!pick.l && <Fill farm={farm} busy={busy} put={put} />}
            {pick.l && <Mine l={pick.l} busy={busy} takeBack={takeBack} />}
          </div>
        </div>
      )}
    </div>
  );
};

/**
 * The buying board: a row of candy to pick from across the top, and under it everyone selling that
 * candy, cheapest first, with the Candy Co-op (always in stock, a little dearer) at the end.
 */
const Shop = ({ farm, toast, offline, first = null }: { farm: Farm; toast: Toast; offline: boolean; first?: CandyId | null }) => {
  const [c, setC] = useState<CandyId>(() => first ?? CANDIES.find((k) => vansNeed(farm, k.id) > 0)?.id ?? farm.unlocked[0] ?? 'lollipop');
  // What is on sale, kept with the candy it was fetched for: while another candy loads, nothing stale shows.
  const [got, setGot] = useState<Partial<Record<CandyId, Listing[]>>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const load = useCallback((candy: CandyId) => {
    fetch(`/api/market/list?c=${candy}`)
      .then((res) => (res.ok ? (res.json() as Promise<MarketList>) : { listings: [] as Listing[] }))
      .then((d) => setGot((g) => ({ ...g, [candy]: [...d.listings].sort((a, b) => Number(!!a.house) - Number(!!b.house) || a.price - b.price) })))
      .catch(() => setGot((g) => ({ ...g, [candy]: g[candy] ?? [] })));
  }, []);
  useEffect(() => {
    if (!offline) load(c);
  }, [c, offline, load]);
  const rows = offline ? [] : (got[c] ?? null);

  const need = vansNeed(farm, c);
  const locked = !farm.unlocked.includes(c);
  const others = (rows ?? []).filter((l) => !l.house && l.seller !== farm.seed);
  const buy = async (l: Listing, q: number) => {
    setBusy(l.id);
    const r = await store.market('buy', { id: l.id, q });
    setBusy(null);
    if (!r) return toast('Could not reach the market', 'bad');
    toast(r.msg, r.ok ? 'good' : 'bad');
    if (r.ok) sfx('coins');
    load(c);
  };

  return (
    <section className="mk-shop">
      <div className="mk-cats" role="tablist" aria-label="Candy">
        {CANDIES.map((k) => {
          const n = vansNeed(farm, k.id);
          const lock = !farm.unlocked.includes(k.id);
          return (
            <button key={k.id} type="button" role="tab" aria-selected={c === k.id} className={`mk-cat ${c === k.id ? 'on' : ''} ${lock ? 'locked' : ''}`} onClick={() => setC(k.id)}>
              <CandyArt c={k.id} size={38} />
              <b>{k.name}</b>
              {n > 0 && <i className="cf-badge">{n}</i>}
              {lock && <Lock size={16} />}
            </button>
          );
        })}
      </div>
      <div className="mk-list">
        <div className="mk-list-h">
          <b className="ol">{CANDY[c].name}</b>
          {need > 0 && (
            <span className="mk-list-need">
              <VanIcon size={28} /> needs {need}
            </span>
          )}
        </div>
        {locked && <p className="mk-list-note">Unlock {CANDY[c].name.toLowerCase()} in Seeds before you buy it.</p>}
        {rows !== null && !locked && others.length === 0 && <p className="mk-list-note">No farmer is selling {CANDY[c].name.toLowerCase()} right now. The Co-op always has some.</p>}
        <ul key={c} className={rows === null ? 'loading' : ''}>
          {/* While the first answer for a candy is on its way, two quiet rows hold the place (no flash of text). */}
          {rows === null && [0, 1].map((k) => <li key={k} className="mk-item ghost" aria-hidden="true" />)}
          {(rows ?? [])
            .filter((l) => l.seller !== farm.seed)
            .map((l) => {
              const q = Math.max(1, Math.min(need || 1, l.house ? 20 : l.q));
              const cost = q * l.price;
              return (
                <li key={l.id} className={`mk-item ${l.house ? 'house' : ''}`}>
                  <span className="mk-item-art">
                    <CandyArt c={l.c} size={42} />
                    {!l.house && <i>×{l.q}</i>}
                  </span>
                  <span className="mk-item-who">
                    <b>{l.house ? HOUSE_NAME : `u/${l.seller}`}</b>
                    <small>
                      <Coin size={14} /> {l.price} each{l.house ? <i> · always in stock</i> : null}
                    </small>
                  </span>
                  <button type="button" className={`cf-buy ${farm.coins < cost ? 'short' : ''}`} disabled={locked || busy !== null || farm.coins < cost} onClick={() => void buy(l, q)}>
                    Buy {q}
                    <span>
                      <Coin size={15} />
                      {cost}
                    </span>
                  </button>
                </li>
              );
            })}
        </ul>
      </div>
    </section>
  );
};

/** The chalkboard on the counter front: what the stall took today, or how it works when nothing has sold yet. */
const Board = ({ farm, empty }: { farm: Farm; empty: boolean }) => {
  const since = store.now() - 24 * 3600 * 1000;
  const today = farm.sales.filter((x) => x.at > since);
  const coins = today.reduce((n, x) => n + x.coins, 0);
  return (
    <div className="mk-board">
      {today.length ? (
        <>
          <small>Sweet! Sold today</small>
          <b>
            <Coin size={18} /> {coins}
          </b>
        </>
      ) : empty ? (
        <>
          <small>Shelves are bare!</small>
          <span>Tap a basket to sell candy</span>
        </>
      ) : (
        <>
          <small>Open for business!</small>
          <span>Granny sells while you farm</span>
        </>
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
        <small>Grow and pick some candy first</small>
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
        Sell for <Coin size={16} /> {q * price}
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
    <b>{l.q > 0 ? `${l.q} ${candyName(store.farm, l.c).toLowerCase()} left` : 'All sold!'}</b>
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
