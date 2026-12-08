// The Daily Rush: an intro, three minutes of play on the day's farm, and one result card.
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { dayNumber } from '../../shared/core';
import { CANDY, TRUCK_MARKUP } from '../../shared/farm/candies';
import { todayPrice } from '../../shared/farm/market';
import { canFill, have, newRushFarm, step, type Action, type Farm, type FarmEvent, type Stamped } from '../../shared/farm/rules';
import { rushPlanFor, rushReward, type RushPlot, type RushToday } from '../../shared/farm/rush';

/** Your own plots, as the Rush lays them out (the Rush is played on your own land). */
const ownPlots = (): RushPlot[] => store.farm.plots.map((p) => ({ x: p.x, y: p.y, candy: p.candy }));
import { CandyArt, Clock, Coin } from './art';
import { Basket, type Pop } from './App';
import { Field } from './field3d/Field3D';
import { store, type FarmLike } from './store';
import { Bay, VanIcon } from './trucks';
import grannyCheer from './img/granny-cheer.webp';
import grannyTalk from './img/granny-talk.webp';

const GRANNY_SAYS = [
  'Every farmer has slow days, dear. Same vans tomorrow, fresh start!',
  'A fine start! Plant the next crop before you pick the last.',
  'Lovely work! Keep a few candies ready before the vans arrive.',
  'Three stars! I could not have done better myself.',
];
import { sfx } from './sound';
import { count } from './util';

/** Runs a rush on this device; the server replays the same actions to score it. */
class RushStore implements FarmLike {
  readonly offline = true;
  farm: Farm;
  log: Stamped[] = [];
  private listeners = new Set<() => void>();
  private evListeners = new Set<(e: FarmEvent[]) => void>();
  private last = Date.now();
  private timer: number;
  constructor(
    readonly day: string,
    readonly start: number,
  ) {
    this.farm = newRushFarm(day, start, ownPlots());
    this.timer = window.setInterval(() => {
      const t = Date.now();
      const dt = Math.min(5, (t - this.last) / 1000);
      this.last = t;
      this.act({ t: 'tick', dt });
    }, 500);
  }
  now = (): number => store.now();
  get over(): boolean {
    return this.now() >= (this.farm.rush?.end ?? 0);
  }
  act(a: Action): FarmEvent[] {
    const at = this.now();
    const f = structuredClone(this.farm);
    const ev: FarmEvent[] = [];
    step(f, a, at, ev);
    if (ev.some((e) => e.e === 'rejected') && a.t !== 'tick') return ev;
    this.farm = f;
    this.log.push({ ...a, at } as Stamped);
    this.listeners.forEach((fn) => fn());
    if (ev.length) this.evListeners.forEach((fn) => fn(ev));
    return ev;
  }
  subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }
  onEvents(fn: (e: FarmEvent[]) => void): () => void {
    this.evListeners.add(fn);
    return () => this.evListeners.delete(fn);
  }
  stop(): void {
    window.clearInterval(this.timer);
  }
}

const Stars = ({ n, size = 34 }: { n: number; size?: number }) => (
  <div className="rs-stars" aria-label={`${n} of 3 stars`}>
    {[0, 1, 2].map((i) => (
      <svg key={i} viewBox="0 0 24 24" width={size} height={size} className={i < n ? 'on' : ''} style={{ animationDelay: `${0.3 + i * 0.25}s` }}>
        <path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4-4.7-4.4 6.4-.8z" />
      </svg>
    ))}
  </div>
);

const demoToday = (): RushToday => ({
  day: new Date().toISOString().slice(0, 10),
  result: { day: '', trucks: 9, total: 13, coins: 284, stars: 2, reward: 81, at: Date.now() },
  streak: { cur: 4, best: 6 },
  town: { players: 38, trucks: 311 },
  top: [],
  rank: 7,
});

export const useRushToday = () => {
  const [data, setData] = useState<RushToday | null>(() => (new URLSearchParams(location.search).get('rush') === 'result' ? demoToday() : null));
  const load = () =>
    fetch('/api/rush/today')
      .then((r) => (r.ok ? (r.json() as Promise<RushToday>) : null))
      .then(setData)
      .catch(() => setData(null));
  useEffect(() => {
    if (new URLSearchParams(location.search).get('rush') === 'result') return;
    void load();
  }, []);
  return [data, setData, load] as const;
};

type Phase = { k: 'intro' } | { k: 'count'; n: number } | { k: 'play'; rs: RushStore } | { k: 'sending' } | { k: 'done'; local?: { trucks: number; coins: number } };

/** What filling every van of a day's Rush pays into your farm (three stars, every van fresh). */
const prize = (plan: ReturnType<typeof rushPlanFor>): number => {
  const coins = plan.trucks.reduce((sum, t) => sum + t.items.reduce((s2, it) => s2 + it.q * todayPrice({}, it.c) * TRUCK_MARKUP, 0), 0);
  return rushReward(Math.round(coins), 3);
};

export const Rush = ({
  today,
  setToday,
  close,
  onPlaying,
}: {
  today: RushToday | null;
  setToday: (t: RushToday) => void;
  close: () => void;
  /** Tells the farm when the Rush's own field is on screen, so only one 3D view runs at a time. */
  onPlaying?: (playing: boolean) => void;
}) => {
  const day = today?.day ?? new Date(store.now()).toISOString().slice(0, 10);
  const plan = rushPlanFor(day, ownPlots());
  const [phase, setPhase] = useState<Phase>(today?.result ? { k: 'done' } : { k: 'intro' });

  useEffect(() => {
    if (phase.k !== 'count') return;
    const id = window.setTimeout(() => {
      if (phase.n > 1) setPhase({ k: 'count', n: phase.n - 1 });
      else setPhase({ k: 'play', rs: new RushStore(day, store.now()) });
    }, 700);
    return () => window.clearTimeout(id);
  }, [phase, day]);

  const finish = async (rs: RushStore) => {
    rs.stop();
    setPhase({ k: 'sending' });
    if (store.offline || today?.result) {
      setPhase({ k: 'done', local: { trucks: rs.farm.stats.delivered, coins: rs.farm.coins } });
      return;
    }
    try {
      const res = await fetch('/api/rush/finish', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ start: rs.start, actions: rs.log }) });
      if (!res.ok) throw new Error(`finish ${res.status}`);
      setToday((await res.json()) as RushToday);
      // The reward went into the farm on the server; pick it up.
      await store.reload();
      setPhase({ k: 'done' });
    } catch {
      setPhase({ k: 'done', local: { trucks: rs.farm.stats.delivered, coins: rs.farm.coins } });
    }
  };

  // Leaving fades the card out before the farm comes back.
  const [leaving, setLeaving] = useState(false);
  const leave = () => {
    if (leaving) return;
    setLeaving(true);
    window.setTimeout(close, 220);
  };
  const playing = phase.k === 'play';
  useEffect(() => {
    onPlaying?.(playing);
  }, [playing, onPlaying]);
  if (phase.k === 'play') return <RushPlay rs={phase.rs} onEnd={() => void finish(phase.rs)} />;

  return (
    <div className={`rs-wrap ${leaving ? 'leaving' : ''}`}>
      <div className="rs-card">
        {phase.k === 'intro' && (
          <>
            <img src={grannyCheer} alt="" className="rs-granny" />
            <small className="rs-eyebrow">Daily Rush · Day {dayNumber(day)}</small>
            <h2>Ready, set, sweet!</h2>
            {/* The prize, not the rules: what a perfect run pays into your own farm. */}
            <p className="rs-prize">
              <Coin size={26} />
              <span>
                Win up to <b>+{prize(plan)}</b> coins for your farm
              </span>
            </p>
            <div className="rs-chips">
              <span>
                <Clock size={18} /> {Math.round(plan.length / 60)} min
              </span>
              <span>
                <VanIcon size={30} /> {plan.trucks.length} vans
              </span>
              <span>
                <i>★★★</i> fill {plan.stars[2]}
              </span>
            </div>
            <div className="rs-crops">
              {plan.candies.map((c) => (
                <span key={c}>
                  <CandyArt c={c} size={40} />
                  {CANDY[c].name}
                </span>
              ))}
            </div>
            <button type="button" className="rs-go" onClick={() => setPhase({ k: 'count', n: 3 })}>
              Let's roll!
            </button>
            <button type="button" className="rs-link" onClick={leave}>
              Maybe later
            </button>
          </>
        )}
        {phase.k === 'count' && <div className="rs-count">{phase.n}</div>}
        {phase.k === 'sending' && <div className="rs-count small">Counting your vans…</div>}
        {phase.k === 'done' && <RushResultCard today={today} local={phase.local} day={day} close={leave} practice={() => setPhase({ k: 'count', n: 3 })} />}
      </div>
    </div>
  );
};

const RushPlay = ({ rs, onEnd }: { rs: RushStore; onEnd: () => void }) => {
  const farm = useSyncExternalStore(
    (fn) => rs.subscribe(fn),
    () => rs.farm,
  );
  const [now, setNow] = useState(() => rs.now());
  const [pops, setPops] = useState<Pop[]>([]);
  const [flash, setFlash] = useState<string | null>(null);
  const seq = useRef(1);
  const ended = useRef(false);
  const listen = useCallback((fn: (evs: FarmEvent[]) => void) => rs.onEvents(fn), [rs]);

  useEffect(() => {
    const id = window.setInterval(() => {
      setNow(rs.now());
      if (rs.over && !ended.current) {
        ended.current = true;
        onEnd();
      }
    }, 200);
    return () => window.clearInterval(id);
  }, [rs, onEnd]);

  useEffect(
    () =>
      rs.onEvents((evs) => {
        for (const e of evs) {
          if (e.e === 'harvested') {
            const id = seq.current++;
            setPops((p) => [...p, { id, i: e.i, text: `+${e.n}` }]);
            window.setTimeout(() => setPops((p) => p.filter((x) => x.id !== id)), 900);
          }
          if (e.e === 'delivered') {
            setFlash(`+${e.coins}`);
            sfx('coins');
          }
          if (e.e === 'truckIn') sfx('horn');
          if (e.e === 'truckLeft') setFlash('Missed one!');
          if (e.e === 'melted') setFlash('Melted!');
        }
      }),
    [rs],
  );
  useEffect(() => {
    if (!flash) return;
    const id = window.setTimeout(() => setFlash(null), 900);
    return () => window.clearTimeout(id);
  }, [flash]);

  const left = Math.max(0, (farm.rush?.end ?? now) - now);
  const secs = Math.ceil(left / 1000);
  return (
    <div className="cf rs-play">
      <header className="rs-hud">
        <div className="rs-pill">
          <VanIcon size={34} /> {farm.stats.delivered}
        </div>
        <div className={`rs-clock ${secs <= 10 ? 'hurry' : ''}`}>
          {Math.floor(secs / 60)}:{String(secs % 60).padStart(2, '0')}
        </div>
        <div className="rs-pill">
          <Coin size={20} /> {farm.coins}
        </div>
      </header>
      <Field st={rs} farm={farm} now={now} pops={pops} onSheet={() => {}} />
      {flash && <div className="rs-flash">{flash}</div>}
      <div className="cf-bottom">
        <Basket st={rs} farm={farm} />
        <Bay
          farm={farm}
          now={now}
          listen={listen}
          onOpen={(id) => {
            // In the Rush a full van loads with one tap; a van still waiting says what it needs.
            const t = farm.trucks.find((x) => x.id === id);
            if (!t) return;
            if (canFill(farm, t)) rs.act({ t: 'deliver', id });
            else {
              const need = t.items.filter((it) => have(farm, it.c) < it.q).map((it) => count(it.q - have(farm, it.c), CANDY[it.c].name, true));
              setFlash(`Needs ${need.join(' and ')}`);
            }
          }}
        />
      </div>
    </div>
  );
};

const RushResultCard = ({ today, local, day, close, practice }: { today: RushToday | null; local?: { trucks: number; coins: number }; day: string; close: () => void; practice: () => void }) => {
  const plan = rushPlanFor(day, ownPlots());
  const [shared, setShared] = useState<'no' | 'busy' | 'yes'>('no');
  const res = today?.result;
  const trucks = local?.trucks ?? res?.trucks ?? 0;
  const coins = local?.coins ?? res?.coins ?? 0;
  const stars = plan.stars.filter((s) => trucks >= s).length;
  const share = async () => {
    setShared('busy');
    const r = await fetch('/api/rush/share', { method: 'POST' })
      .then((x) => x.json() as Promise<{ ok: boolean }>)
      .catch(() => ({ ok: false }));
    setShared(r.ok ? 'yes' : 'no');
  };
  return (
    <>
      <small className="rs-eyebrow">
        Daily Rush · Day {dayNumber(day)}
        {local && res ? ' · practice' : ''}
      </small>
      <Stars n={stars} />
      <h2>
        {trucks} of {plan.trucks.length} vans
      </h2>
      <p className="rs-granny-says">
        <img src={grannyTalk} alt="" />
        {GRANNY_SAYS[stars]}
      </p>
      <p className="rs-coins">
        <Coin size={18} /> {coins} coins
        {res && !local ? (
          <>
            {' '}
            · <b>+{res.reward} to your farm</b>
          </>
        ) : null}
      </p>
      {today && res && (
        <div className="rs-stats">
          <div>
            <b>{today.rank ? `#${today.rank}` : '–'}</b>
            <small>of {today.town.players} today</small>
          </div>
          <div>
            <b>{today.streak.cur}</b>
            <small>day streak</small>
          </div>
          <div>
            <b>{today.town.trucks}</b>
            <small>vans filled by the town</small>
          </div>
        </div>
      )}
      {!store.offline && res && (
        <button type="button" className="rs-go" disabled={shared !== 'no'} onClick={() => void share()}>
          {shared === 'yes' ? 'Shared in the comments' : shared === 'busy' ? 'Sharing…' : 'Share my result'}
        </button>
      )}
      <button type="button" className={res ? 'rs-link' : 'rs-go'} onClick={close}>
        Back to my farm
      </button>
      {res && (
        <button type="button" className="rs-link small" onClick={practice}>
          Practice again (not scored)
        </button>
      )}
      <small className="rs-next">Next rush in {untilTomorrow()}</small>
    </>
  );
};

/** Time left until the next Daily Rush (a new one starts at midnight UTC), e.g. "6h 12m". */
const untilTomorrow = (): string => {
  const now = store.now();
  const next = Math.ceil(now / 86_400_000) * 86_400_000;
  const m = Math.max(1, Math.round((next - now) / 60_000));
  return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`;
};
