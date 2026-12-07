// The market and your stall, as sheets over the farm so they can be used while playing.
import { useCallback, useEffect, useState } from 'react';
import { CANDY, CANDIES, type CandyId } from '../../shared/farm/candies';
import { HOUSE_NAME, STALL_MAX, priceBand, slotPrice, todayPrice, type Listing } from '../../shared/farm/market';
import { have, level, type Farm } from '../../shared/farm/rules';
import type { MarketList, MyStall } from '../../shared/farm/api';
import { CandyArt, Coin, Lock } from './art';
import { store } from './store';

const ago = (ms: number): string => {
  const m = Math.round(ms / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  return h < 24 ? `${h} h ago` : `${Math.round(h / 24)} d ago`;
};

/** The candy a waiting truck still needs and you lack, if any: the most useful tab to open on. */
const neededCandy = (f: Farm): CandyId | null => {
  for (const t of f.trucks) for (const it of t.items) if (have(f, it.c) < it.q) return it.c;
  return null;
};

export const MarketSheet = ({ farm, start, toast }: { farm: Farm; start?: CandyId; toast: (t: string, tone?: 'good' | 'bad') => void }) => {
  const [c, setC] = useState<CandyId>(start ?? neededCandy(farm) ?? 'lollipop');
  const [data, setData] = useState<MarketList | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const open = farm.unlocked.includes(c);
  const lv = level(farm);

  const load = useCallback(
    () =>
      fetch(`/api/market/list?c=${c}`)
        .then((res) => (res.ok ? (res.json() as Promise<MarketList>) : null))
        .then((d) => setData(d))
        .catch(() => setData(null)),
    [c],
  );

  useEffect(() => {
    if (open && (!store.offline || store.demo)) void load();
  }, [open, load]);

  const buy = async (l: Listing, q: number) => {
    setBusy(l.id);
    const r = await store.market('buy', { id: l.id, q });
    setBusy(null);
    if (!r) return toast('Could not reach the market', 'bad');
    toast(r.msg, r.ok ? 'good' : 'bad');
    void load();
  };

  const need = farm.trucks.reduce((s, t) => s + (t.items.find((it) => it.c === c)?.q ?? 0), 0);
  const mine = have(farm, c);

  return (
    <>
      <h2>Market</h2>
      <div className="cf-tabs" role="tablist">
        {CANDIES.map((k) => (
          <button
            key={k.id}
            type="button"
            role="tab"
            aria-selected={k.id === c}
            className={k.id === c ? 'on' : ''}
            onClick={() => {
              setData(null);
              setC(k.id);
            }}
            aria-label={k.name}
          >
            <CandyArt c={k.id} size={30} className={farm.unlocked.includes(k.id) ? '' : 'cf-dim'} />
            {!farm.unlocked.includes(k.id) && <Lock size={14} />}
          </button>
        ))}
      </div>

      {!open ? (
        <div className="cf-locked">
          <CandyArt c={c} size={56} className="cf-dim" />
          <b>Unlock {CANDY[c].name} to see who is selling it</b>
          {lv >= CANDY[c].level ? (
            <button type="button" className="cf-wide cf-primary" disabled={farm.coins < CANDY[c].unlock} onClick={() => store.act({ t: 'unlock', c })}>
              Unlock · <Coin size={14} /> {CANDY[c].unlock}
            </button>
          ) : (
            <small>Reach level {CANDY[c].level} first</small>
          )}
        </div>
      ) : store.offline && !store.demo ? (
        <p className="cf-empty">Sign in to Reddit to trade with other players.</p>
      ) : (
        <>
          <div className="cf-mhead">
            <span>
              Today’s price <b>{data?.today ?? todayPrice(farm.mult, c)}</b>
              <Trend pct={Math.round(((farm.mult[c] ?? 1) - 1) * 100)} />
            </span>
            <span>
              You have <b>{mine}</b>
              {need > mine ? ` · trucks want ${need - mine} more` : ''}
            </span>
          </div>
          {!data ? (
            <p className="cf-empty">Opening the stalls…</p>
          ) : (
            <ul className="cf-list">
              {data.listings.map((l) => {
                const own = l.seller === store.user;
                return (
                  <li key={l.id} className={l.house ? 'house' : own ? 'own' : ''}>
                    <span className="cf-avatar">{l.house ? 'Co' : l.seller.slice(0, 1).toUpperCase()}</span>
                    <div>
                      <b>{l.house ? HOUSE_NAME : own ? 'Your stall' : `u/${l.seller}`}</b>
                      <small>{l.house ? 'Always open' : `${l.q} left`}</small>
                    </div>
                    <span className="cf-price">
                      <Coin size={15} />
                      {l.price}
                    </span>
                    {!own && (
                      <button type="button" disabled={busy !== null || farm.coins < l.price} onClick={() => void buy(l, 1)}>
                        {busy === l.id ? '…' : 'Buy 1'}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </>
  );
};

export const StallSheet = ({ farm, toast }: { farm: Farm; toast: (t: string, tone?: 'good' | 'bad') => void }) => {
  const [mine, setMine] = useState<Listing[] | null>(() =>
    store.demo
      ? [
          { id: 'd1', seller: 'you', c: 'gumdrop', q: 3, price: 7 },
          { id: 'd2', seller: 'you', c: 'lollipop', q: 0, price: 5 },
        ]
      : null,
  );
  const [adding, setAdding] = useState(false);
  const stocked = CANDIES.filter((k) => (farm.pantry[k.id] ?? 0) > 0);
  const first = stocked[0]?.id ?? null;
  const [c, setC] = useState<CandyId | null>(first);
  const [q, setQ] = useState(first ? Math.min(farm.pantry[first] ?? 1, 5) : 1);
  const [price, setPrice] = useState(first ? todayPrice(farm.mult, first) : 0);
  const [busy, setBusy] = useState(false);
  const pick = (k: CandyId) => {
    setC(k);
    setQ(Math.min(farm.pantry[k] ?? 1, 5));
    setPrice(todayPrice(farm.mult, k));
  };

  const load = useCallback(
    () =>
      fetch('/api/market/mine')
        .then((res) => (res.ok ? (res.json() as Promise<MyStall>) : { listings: [] }))
        .then((d) => setMine(d.listings))
        .catch(() => setMine([])),
    [],
  );

  useEffect(() => {
    if (store.offline) return;
    void load();
    if (store.farm.unread) store.act({ t: 'seen' });
  }, [load]);

  if (store.offline && !store.demo) return <p className="cf-empty">Sign in to Reddit to open a stall.</p>;

  const used = mine?.length ?? 0;
  const free = farm.stallSlots - used;

  const sell = async () => {
    if (!c) return;
    setBusy(true);
    const r = await store.market('sell', { c, q, price });
    setBusy(false);
    if (!r) return toast('Could not reach the market', 'bad');
    toast(r.msg, r.ok ? 'good' : 'bad');
    if (r.ok) {
      setAdding(false);
      void load();
    }
  };

  const takeBack = async (l: Listing) => {
    setBusy(true);
    const r = await store.market('unlist', { id: l.id });
    setBusy(false);
    if (r) toast(r.msg, r.ok ? 'good' : 'bad');
    void load();
  };

  if (adding) {
    const max = c ? (farm.pantry[c] ?? 0) : 0;
    const [lo, hi] = c ? priceBand(farm.mult, c) : [1, 1];
    return (
      <>
        <h2>Sell in your stall</h2>
        <p className="cf-sub">Candy in your stall keeps its full value until someone buys it.</p>
        {!stocked.length ? (
          <p className="cf-empty">Your pantry is empty. Harvest some candy and tap Store first.</p>
        ) : (
          <>
            <div className="cf-chips">
              {stocked.map((k) => (
                <button type="button" key={k.id} className={c === k.id ? 'on' : ''} onClick={() => pick(k.id)}>
                  <CandyArt c={k.id} size={28} />
                  {k.name} ×{farm.pantry[k.id]}
                </button>
              ))}
            </div>
            {c && (
              <div className="cf-form">
                <label>
                  <span>How many</span>
                  <div className="cf-step">
                    <button type="button" onClick={() => setQ((n) => Math.max(1, n - 1))} aria-label="Fewer">
                      −
                    </button>
                    <b>{q}</b>
                    <button type="button" onClick={() => setQ((n) => Math.min(max, n + 1))} aria-label="More">
                      +
                    </button>
                  </div>
                </label>
                <label>
                  <span>
                    Price each <small>(today {todayPrice(farm.mult, c)})</small>
                  </span>
                  <div className="cf-step">
                    <button type="button" onClick={() => setPrice((p) => Math.max(lo, p - 1))} aria-label="Cheaper">
                      −
                    </button>
                    <b>
                      <Coin size={15} /> {price}
                    </b>
                    <button type="button" onClick={() => setPrice((p) => Math.min(hi, p + 1))} aria-label="Dearer">
                      +
                    </button>
                  </div>
                </label>
              </div>
            )}
            <button type="button" className="cf-wide cf-primary" disabled={!c || busy || q > max || free < 1} onClick={() => void sell()}>
              {free < 1 ? 'Your stall is full' : `List ${q} for ${q * price} coins`}
            </button>
          </>
        )}
        <button type="button" className="cf-wide" onClick={() => setAdding(false)}>
          Back to your stall
        </button>
      </>
    );
  }

  return (
    <>
      <h2>Your stall</h2>
      <p className="cf-sub">Other Redditors buy from here while you are away. Listed candy never loses value.</p>
      <ul className="cf-slots">
        {(mine ?? []).map((l) => (
          <li key={l.id}>
            <CandyArt c={l.c} size={36} />
            <div>
              <b>{l.q > 0 ? `${l.q} left` : 'Sold out'}</b>
              <small>
                <Coin size={12} /> {l.price} each
              </small>
            </div>
            <button type="button" disabled={busy} onClick={() => void takeBack(l)}>
              {l.q > 0 ? 'Take back' : 'Clear'}
            </button>
          </li>
        ))}
        {Array.from({ length: Math.max(0, free) }, (_, k) => (
          <li key={`free${k}`} className="free">
            <button type="button" onClick={() => setAdding(true)}>
              + Sell candy
            </button>
          </li>
        ))}
      </ul>
      {farm.stallSlots < STALL_MAX && (
        <button type="button" className="cf-wide" disabled={farm.coins < slotPrice(farm.stallSlots)} onClick={() => store.act({ t: 'buySlot' })}>
          {farm.coins < slotPrice(farm.stallSlots) ? (
            <>
              Another slot costs <Coin size={14} /> {slotPrice(farm.stallSlots)} · need {slotPrice(farm.stallSlots) - farm.coins} more
            </>
          ) : (
            <>
              Add a slot · <Coin size={14} /> {slotPrice(farm.stallSlots)}
            </>
          )}
        </button>
      )}
      <h3>Sales</h3>
      {farm.sales.length ? (
        <ul className="cf-sales">
          {farm.sales.slice(0, 12).map((s, k) => (
            <li key={`${s.at}${k}`}>
              <CandyArt c={s.c} size={24} />
              <span>
                <b>u/{s.buyer}</b> bought {s.q} · <b>+{s.coins}</b>
              </span>
              <small>{ago(store.now() - s.at)}</small>
            </li>
          ))}
        </ul>
      ) : (
        <p className="cf-empty">No sales yet. List some candy and check back later.</p>
      )}
    </>
  );
};

/** How today's price compares with usual: a small up or down chip. */
const Trend = ({ pct }: { pct: number }) =>
  pct === 0 ? null : (
    <span className={`cf-trend ${pct > 0 ? 'up' : 'down'}`}>
      {pct > 0 ? '▲' : '▼'} {Math.abs(pct)}%
    </span>
  );
