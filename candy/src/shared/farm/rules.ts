// The farm's rules as one pure reducer. The client runs it straight away (so taps feel instant);
// the server runs the same actions on its own copy and that copy is the truth.
import { makeRng } from '../core';
import { nextLot } from './land';
import { STALL_MAX, STALL_START, coopPrice, slotPrice, todayPrice, type Sale } from './market';
import { RUSH_GATE, rushPlanFor, type RushPlot } from './rush';
import { DAY_SEEDS, type Recipe } from './lab';
import {
  BASKET_FADE,
  BASKET_FLOOR,
  CANDY,
  CANDY_IDS,
  FERTILISER_PRICE,
  TIP_MAX,
  TRUCK_MARKUP,
  jarSize,
  levelFor,
  meltAfter,
  plotPrice,
  truckRules,
  type CandyId,
} from './candies';

export type Plot = {
  x: number;
  y: number;
  candy: CandyId;
  /** empty: nothing planted. dry: seed in, needs water. growing: watered; ripe once now >= readyAt. */
  stage: 'empty' | 'dry' | 'growing';
  readyAt?: number;
  /** Seconds of play left before a ripe crop melts. Starts when the crop is first seen ripe. */
  melt?: number;
  /** Fertilised: grows twice as fast and gives two crates. */
  fert?: boolean;
};

/** A crate in the harvest basket. f = freshness, 1 down to BASKET_FLOOR. */
export type Crate = { c: CandyId; f: number };

export type Truck = {
  id: number;
  items: { c: CandyId; q: number }[];
  /** Coins for the order with fresh candy, before the tip. */
  pay: number;
  /** Seconds of play left before it drives off, and what it started with. */
  wait: number;
  waitMax: number;
};

export type Farm = {
  v: 1;
  seed: string;
  coins: number;
  xp: number;
  seeds: Partial<Record<CandyId, number>>;
  pantry: Partial<Record<CandyId, number>>;
  basket: Crate[];
  fert: number;
  unlocked: CandyId[];
  plots: Plot[];
  trucks: Truck[];
  truckSeq: number;
  nextTruckAt: number;
  /** Time of the last action applied (ms). */
  lastAt: number;
  stats: { delivered: number; harvested: number; trucks: number; missed: number; melted: number; /** Crates of the Candy of the Day delivered (royalties). */ special?: number };
  /** Market: stall size, today's price multipliers (set by the server each day), and sales news. */
  stallSlots: number;
  priceDay: string;
  mult: Partial<Record<CandyId, number>>;
  sales: Sale[];
  unread: number;
  /** Neighbours who watered a plot here (newest last, the last 20). */
  helps?: { by: string; at: number }[];
  /** Set only on a Daily Rush farm: trucks come from the day's fixed plan instead of the clock. */
  rush?: { day: string; start: number; end: number; next: number; /** The player's own plots it is played on. */ own?: RushPlot[] };
  /** Today's Candy of the Day (the Lab's winner), set by the server; how 'special' looks and what it is called. */
  cotd?: { day: string; name: string; by: string; house?: boolean; recipe: Recipe };
};

/** What a van pays for one crate: today's price with the van's markup, double for the Candy of the Day. */
export const vanUnit = (f: Farm, c: CandyId): number => todayPrice(f.mult, c) * TRUCK_MARKUP * (c === 'special' ? 2 : 1);

/**
 * A new day on this farm: today's Candy of the Day (or none). On the first visit of a day, yesterday's
 * leftover Candy of the Day in the pantry is bought by the Co-op at full price (it is not tomorrow's
 * candy any more), and today's free seeds arrive.
 */
export const newDay = (f: Farm, fresh: boolean, cotd: Farm['cotd'] | null, now: number): void => {
  if (fresh) {
    const left = f.pantry.special ?? 0;
    if (left > 0) {
      const coins = left * todayPrice(f.mult, 'special');
      f.coins += coins;
      f.pantry.special = 0;
      f.sales = [{ at: now, buyer: '#coop', c: 'special' as const, q: left, coins }, ...f.sales].slice(0, 30);
      f.unread += 1;
    }
    if (cotd) f.seeds.special = (f.seeds.special ?? 0) + DAY_SEEDS;
  }
  if (cotd) {
    f.cotd = cotd;
    if (!f.unlocked.includes('special')) f.unlocked.push('special');
  } else {
    delete f.cotd;
    f.unlocked = f.unlocked.filter((c) => c !== 'special');
  }
};

export type Action =
  | { t: 'tick'; dt: number }
  | { t: 'plant'; i: number }
  | { t: 'water'; i: number }
  | { t: 'harvest'; i: number }
  | { t: 'store' }
  | { t: 'away' }
  | { t: 'deliver'; id: number }
  | { t: 'dismiss'; id: number }
  | { t: 'buySeeds'; c: CandyId; n: number }
  | { t: 'unlock'; c: CandyId }
  | { t: 'buyPlot'; x: number; y: number; c: CandyId }
  | { t: 'setCandy'; i: number; c: CandyId }
  | { t: 'buyFert'; n: number }
  | { t: 'sellCoop'; c: CandyId; n: number }
  | { t: 'fert'; i: number }
  | { t: 'buySlot' }
  | { t: 'seen' };

/** Every action is stamped with the time it happened (ms since epoch, server-aligned). */
export type Stamped = Action & { at: number };

export type FarmEvent =
  | { e: 'truckIn'; id: number }
  | { e: 'truckLeft'; id: number }
  | { e: 'delivered'; id: number; coins: number; tip: number }
  | { e: 'melted'; i: number }
  | { e: 'harvested'; i: number; c: CandyId; n: number }
  | { e: 'levelUp'; level: number }
  | { e: 'stored'; n: number; auto: boolean }
  | { e: 'rejected'; t: Action['t']; why: string }
  | { e: 'gift'; c: CandyId; n: number }
  | { e: 'soldCoop'; c: CandyId; n: number; coins: number; /** Sold because its jar was full. */ full?: boolean };

/** A new farm: two lollipop and two gumdrop plots, a few seeds, and a truck already waiting. */
export const newFarm = (seed: string, now: number): Farm => {
  const f: Farm = {
    v: 1,
    seed,
    coins: 20,
    xp: 0,
    seeds: { lollipop: 6, gumdrop: 6 },
    pantry: {},
    basket: [],
    fert: 1,
    unlocked: ['lollipop', 'gumdrop'],
    plots: [
      { x: 0, y: 0, candy: 'lollipop', stage: 'empty' },
      { x: 1, y: 0, candy: 'lollipop', stage: 'empty' },
      // The gumdrops are already coming up, so a new farm is not bare dirt; they ripen about when the
      // tour (which sows the lollipops) is over, so nothing melts while Granny is talking.
      { x: 0, y: 1, candy: 'gumdrop', stage: 'growing', readyAt: now + 150_000 },
      { x: 1, y: 1, candy: 'gumdrop', stage: 'growing', readyAt: now + 170_000 },
    ],
    trucks: [],
    truckSeq: 0,
    nextTruckAt: now,
    lastAt: now,
    stats: { delivered: 0, harvested: 0, trucks: 0, missed: 0, melted: 0 },
    stallSlots: STALL_START,
    priceDay: '',
    mult: {},
    sales: [],
    unread: 0,
  };
  // The first truck asks for two lollipops: the very first thing a newcomer can grow.
  f.trucks.push(makeTruck(f, [{ c: 'lollipop', q: 2 }], true)!);
  f.nextTruckAt = now + truckRules(1).every * 1000;
  return f;
};

export const level = (f: Farm): number => levelFor(f.xp);

/**
 * Granny Taffy's own farm, for the town list: game-made content (never presented as a player), so a
 * lone visitor on day one still has a big farm to look at. Its crops cycle with the clock, so it is
 * always partly ripe, partly growing.
 */
export const showcaseFarm = (now: number): Farm => {
  const f = newFarm('granny-taffy', now);
  f.trucks = [];
  f.xp = 240;
  f.coins = 0;
  f.unlocked = CANDY_IDS.slice(0, 8);
  const layout: CandyId[][] = [
    ['lollipop', 'lollipop', 'gumdrop', 'gumdrop'],
    ['cane', 'jellybean', 'jellybean', 'cotton'],
    ['choco', 'cane', 'cotton', 'marsh'],
    ['marsh', 'lollipop', 'choco', 'gumdrop'],
  ];
  f.plots = layout.flatMap((row, y) =>
    row.map((candy, x) => {
      const grow = CANDY[candy].grow * 1000;
      // Each plot started at a different moment of a repeating cycle: some ripe, some growing.
      const phase = ((x * 7 + y * 13) % 10) / 10;
      const start = now - ((now / 1000 + phase * CANDY[candy].grow * 1.6) % (CANDY[candy].grow * 1.6)) * 1000;
      return { x: x - 1, y: y - 1, candy, stage: 'growing' as const, readyAt: start + grow };
    }),
  );
  // Two plots are always sown and thirsty, so a visitor can try lending a hand.
  for (const i of [5, 10]) {
    const p = f.plots[i]!;
    p.stage = 'dry';
    delete p.readyAt;
  }
  f.stats = { delivered: 212, harvested: 640, trucks: 230, missed: 9, melted: 4 };
  return f;
};

export const isRipe = (p: Plot, now: number): boolean => p.stage === 'growing' && p.readyAt !== undefined && now >= p.readyAt;

/** Crates of a candy you could hand over right now (pantry plus basket). */
export const have = (f: Farm, c: CandyId): number => (f.pantry[c] ?? 0) + f.basket.filter((x) => x.c === c).length;

export const canFill = (f: Farm, t: Truck): boolean => t.items.every((it) => have(f, it.c) >= it.q);

/** The speed tip a truck would add if filled now. */
export const tipFor = (t: Truck): number => Math.round(t.pay * TIP_MAX * Math.max(0, t.wait / t.waitMax));

/** With no van waiting, the longest the road stays empty. */
const EMPTY_ROAD_MS = 10_000;

/** Crates of a candy that the vans already waiting ask for. */
const queued = (f: Farm, c: CandyId): number => f.trucks.reduce((s, t) => s + (t.items.find((it) => it.c === c)?.q ?? 0), 0);
const plotsOf = (f: Farm, c: CandyId): number => f.plots.filter((p) => p.candy === c).length;

/** Could the player hand over or grow this candy at all right now? (Not if it needs seeds they cannot pay for.) */
const inReach = (f: Farm, c: CandyId): boolean =>
  (f.seeds[c] ?? 0) > 0 || have(f, c) > 0 || f.coins >= CANDY[c].seed || f.plots.some((p) => p.candy === c && p.stage !== 'empty');

/**
 * How many more crates of a candy a new van may ask for. The farm can only grow so much of a candy in
 * a few minutes (its plots, and how long the candy takes), and the vans already waiting have claimed
 * some of that. Candy stored in the pantry makes room for more: a full pantry brings bigger orders.
 */
const roomFor = (f: Farm, c: CandyId, lv: number): number => {
  const horizon = lv <= 3 ? 90 : lv <= 7 ? 150 : 210;
  const cap = Math.max(1, Math.round((plotsOf(f, c) * horizon) / (CANDY[c].grow + 8)));
  return cap + Math.min(have(f, c), cap) - queued(f, c);
};

/** A new van and its order, or null when the farm has no room for another order just now. */
const makeTruck = (f: Farm, fixed?: { c: CandyId; q: number }[], patient = false): Truck | null => {
  const lv = level(f);
  const r = truckRules(lv);
  const rng = makeRng(`${f.seed}:truck:${f.truckSeq}`);
  let items = fixed;
  if (!items) {
    // Ask for candy this farm can actually grow: unlocked, planted in at least one plot, within the
    // player's means, and not already asked for by more vans than its plots can keep up with. A candy
    // on more plots is asked for more often (the pool keeps one entry per plot).
    const grown = f.plots.map((p) => p.candy).filter((c) => f.unlocked.includes(c));
    const room = new Map<CandyId, number>();
    for (const c of new Set(grown)) room.set(c, inReach(f, c) ? roomFor(f, c, lv) : 0);
    const pool = grown.filter((c) => (room.get(c) ?? 0) >= 1);
    if (!pool.length) return null;
    const kinds = Math.min(r.kinds, new Set(pool).size);
    const chosen: CandyId[] = [];
    while (chosen.length < kinds) {
      const c = rng.pick(pool);
      if (!chosen.includes(c)) chosen.push(c);
    }
    const total = rng.int(Math.max(r.min, kinds), r.max);
    const q = chosen.map(() => 1);
    for (let k = kinds; k < total; k++) {
      // One more crate, of a candy that still has room for it.
      const open = chosen.map((c, i) => i).filter((i) => q[i]! < (room.get(chosen[i]!) ?? 0));
      if (!open.length) break;
      q[rng.pick(open)]! += 1;
    }
    items = chosen.map((c, i) => ({ c, q: q[i]! }));
  }
  const pay = Math.round(items.reduce((s, it) => s + it.q * vanUnit(f, it.c), 0));
  // Time to grow what this order still needs: the crates not already in the pantry, after the vans
  // ahead of it have had theirs. Each candy needs as many grow cycles as those crates divided by the
  // plots it is on (one crate per plot per harvest); the slowest candy sets the pace.
  const need = Math.max(
    ...items.map((it) => {
      const short = f.rush ? it.q : Math.max(0, queued(f, it.c) + it.q - have(f, it.c));
      return Math.ceil(short / Math.max(1, plotsOf(f, it.c))) * CANDY[it.c].grow;
    }),
  );
  const qty = items.reduce((s, it) => s + it.q, 0);
  // The very first truck waits a long time: a newcomer is still learning to plant and water.
  const waitMax = patient ? 240 : Math.max(f.rush ? 30 : 75, Math.round(r.slack * (need + 6 * qty)));
  f.truckSeq += 1;
  f.stats.trucks += 1;
  return { id: f.truckSeq, items, pay, wait: waitMax, waitMax };
};

/** Trucks arrive on their own rhythm in real time, even while you are away, until the gate is full. */
const arrive = (f: Farm, now: number, ev: FarmEvent[]): void => {
  if (f.rush) {
    // Daily Rush: the day's trucks arrive at fixed seconds after the start, the same for everyone.
    const plan = rushPlanFor(f.rush.day, f.rush.own);
    const t = (Math.min(now, f.rush.end) - f.rush.start) / 1000;
    while (f.rush.next < plan.trucks.length && plan.trucks[f.rush.next]!.at <= t) {
      if (f.trucks.length < RUSH_GATE) {
        const truck = makeTruck(f, plan.trucks[f.rush.next]!.items)!;
        f.trucks.push(truck);
        ev.push({ e: 'truckIn', id: truck.id });
      } else f.stats.missed += 1;
      f.rush.next += 1;
    }
    return;
  }
  const every = truckRules(level(f)).every * 1000;
  // An empty road is dull: once the last van has gone, the next is never more than a few seconds away.
  // (Not during Granny's first tour, and not while the farm has nothing a van could ask for.)
  if (!f.trucks.length && f.stats.delivered > 0 && f.nextTruckAt - now > EMPTY_ROAD_MS) f.nextTruckAt = now + EMPTY_ROAD_MS;
  if (now < f.nextTruckAt) return;
  const due = Math.floor((now - f.nextTruckAt) / every) + 1;
  const gate = truckRules(level(f)).gate;
  for (let k = 0; k < due && f.trucks.length < gate; k++) {
    const t = makeTruck(f);
    // Every candy the farm grows is spoken for: no van this time round.
    if (!t) break;
    f.trucks.push(t);
    ev.push({ e: 'truckIn', id: t.id });
  }
  f.nextTruckAt += due * every;
};

const reject = (ev: FarmEvent[], t: Action['t'], why: string): void => {
  ev.push({ e: 'rejected', t, why });
};

const storeBasket = (f: Farm, ev: FarmEvent[], auto: boolean): void => {
  if (!f.basket.length) return;
  for (const x of f.basket) f.pantry[x.c] = (f.pantry[x.c] ?? 0) + 1;
  ev.push({ e: 'stored', n: f.basket.length, auto });
  f.basket = [];
};

/**
 * A farm with nothing left (no coins for seeds, no seeds, nothing growing, nothing picked or stored)
 * could never earn again. Granny leaves a few seeds for the first plot's candy so play can go on.
 */
const rescue = (f: Farm, ev: FarmEvent[]): void => {
  if (f.rush || !f.plots.length) return;
  // The cheapest candy on the farm's plots: what the player could have bought seeds for.
  const c = f.plots.map((p) => p.candy).reduce((a, b) => (CANDY[b].seed < CANDY[a].seed ? b : a));
  if (f.coins >= CANDY[c].seed * 5) return;
  if (CANDY_IDS.some((id) => (f.seeds[id] ?? 0) > 0 || (f.pantry[id] ?? 0) > 0)) return;
  if (f.basket.length || f.plots.some((p) => p.stage !== 'empty')) return;
  const n = Math.min(4, Math.max(2, f.plots.filter((p) => p.candy === c).length * 2));
  f.seeds[c] = n;
  ev.push({ e: 'gift', c, n });
};

const isInt = (n: unknown, lo: number, hi: number): boolean => typeof n === 'number' && Number.isInteger(n) && n >= lo && n <= hi;
const isCandy = (c: unknown): boolean => typeof c === 'string' && CANDY_IDS.some((id) => id === c);

/** Actions arrive from the client: anything with a missing or odd field is refused, never applied. */
export const validAction = (a: Action): boolean => {
  switch (a.t) {
    case 'tick':
      return typeof a.dt === 'number' && Number.isFinite(a.dt);
    case 'plant':
    case 'water':
    case 'harvest':
    case 'fert':
      return isInt(a.i, 0, 10_000);
    case 'deliver':
    case 'dismiss':
      return isInt(a.id, 0, 1e9);
    case 'buySeeds':
      return isCandy(a.c) && isInt(a.n, 1, 100);
    case 'unlock':
      return isCandy(a.c);
    case 'buyPlot':
      return isCandy(a.c) && isInt(a.x, -1000, 1000) && isInt(a.y, -1000, 1000);
    case 'setCandy':
      return isCandy(a.c) && isInt(a.i, 0, 10_000);
    case 'buyFert':
      return isInt(a.n, 1, 20);
    case 'sellCoop':
      return isCandy(a.c) && isInt(a.n, 1, 999);
    case 'store':
    case 'away':
    case 'buySlot':
    case 'seen':
      return true;
    default:
      return false;
  }
};

/** Applies one action at time `now`, changing `f` in place. Invalid actions are skipped with a 'rejected' event. */
export const step = (f: Farm, a: Action, now: number, ev: FarmEvent[]): void => {
  if (!validAction(a)) return reject(ev, a.t, 'bad action');
  arrive(f, now, ev);
  rescue(f, ev);
  if (f.rush && (now > f.rush.end || now < f.rush.start)) return reject(ev, a.t, 'rush over');
  const lvBefore = level(f);
  switch (a.t) {
    case 'tick': {
      // Only time spent playing counts here: trucks' patience, ripe crops melting, basket fading.
      const dt = Math.max(0, Math.min(10, a.dt));
      // Until the first van is loaded the player is still learning (Granny's tour): nothing is lost
      // to the clock, so vans keep waiting and ripe candy does not melt.
      const learning = !f.rush && f.stats.delivered === 0;
      if (!learning) for (const t of f.trucks) t.wait -= dt;
      for (const t of f.trucks.filter((x) => x.wait <= 0)) {
        ev.push({ e: 'truckLeft', id: t.id });
        f.stats.missed += 1;
      }
      f.trucks = f.trucks.filter((x) => x.wait > 0);
      f.plots.forEach((p, i) => {
        if (!isRipe(p, now)) return;
        if (p.melt === undefined) p.melt = meltAfter(lvBefore, CANDY[p.candy].grow);
        else if (!learning) p.melt -= dt;
        if (p.melt <= 0) {
          p.stage = 'empty';
          delete p.readyAt;
          delete p.melt;
          delete p.fert;
          f.stats.melted += 1;
          ev.push({ e: 'melted', i });
        }
      });
      const drop = (dt / BASKET_FADE) * (1 - BASKET_FLOOR);
      for (const x of f.basket) x.f = Math.max(BASKET_FLOOR, x.f - drop);
      break;
    }
    case 'plant': {
      const p = f.plots[a.i];
      if (!p || p.stage !== 'empty') return reject(ev, a.t, 'not empty');
      if ((f.seeds[p.candy] ?? 0) < 1) return reject(ev, a.t, 'no seeds');
      f.seeds[p.candy] = (f.seeds[p.candy] ?? 0) - 1;
      p.stage = 'dry';
      break;
    }
    case 'water': {
      const p = f.plots[a.i];
      if (!p || p.stage !== 'dry') return reject(ev, a.t, 'not dry');
      p.stage = 'growing';
      p.readyAt = now + CANDY[p.candy].grow * 1000 * (p.fert ? 0.5 : 1);
      break;
    }
    case 'harvest': {
      const p = f.plots[a.i];
      if (!p || !isRipe(p, now)) return reject(ev, a.t, 'not ripe');
      const n = p.fert ? 2 : 1;
      if (f.rush) {
        // In the Daily Rush picked candy waits in the basket, where it slowly loses its freshness.
        for (let k = 0; k < n; k++) f.basket.push({ c: p.candy, f: 1 });
      } else {
        // On your own farm picked candy goes straight to the pantry (with anything an older save left in the basket).
        storeBasket(f, ev, true);
        // A jar holds only so much: what does not fit is sold to the Co-op at once, at its half price.
        const had = f.pantry[p.candy] ?? 0;
        const fits = Math.max(0, Math.min(n, jarSize(lvBefore) - had));
        f.pantry[p.candy] = had + fits;
        if (n > fits) {
          const coins = (n - fits) * coopPrice(f.mult, p.candy);
          f.coins += coins;
          ev.push({ e: 'soldCoop', c: p.candy, n: n - fits, coins, full: true });
        }
      }
      f.stats.harvested += n;
      ev.push({ e: 'harvested', i: a.i, c: p.candy, n });
      p.stage = 'empty';
      delete p.readyAt;
      delete p.melt;
      delete p.fert;
      break;
    }
    case 'store':
      // The Daily Rush has no pantry: a crafted run must not dodge freshness this way.
      if (f.rush) return reject(ev, a.t, 'rush');
      storeBasket(f, ev, false);
      break;
    case 'away':
      storeBasket(f, ev, true);
      break;
    case 'deliver': {
      const t = f.trucks.find((x) => x.id === a.id);
      if (!t) return reject(ev, a.t, 'no truck');
      if (!canFill(f, t)) return reject(ev, a.t, 'short');
      let value = 0;
      for (const it of t.items) {
        let need = it.q;
        // Pantry candy is always fresh, so it goes first; then the freshest basket crates.
        const fromPantry = Math.min(need, f.pantry[it.c] ?? 0);
        f.pantry[it.c] = (f.pantry[it.c] ?? 0) - fromPantry;
        const unit = vanUnit(f, it.c);
        value += fromPantry * unit;
        need -= fromPantry;
        if (need > 0) {
          const mine = f.basket.filter((x) => x.c === it.c).sort((p, q) => q.f - p.f).slice(0, need);
          for (const x of mine) {
            value += unit * x.f;
            f.basket.splice(f.basket.indexOf(x), 1);
          }
        }
      }
      const tip = tipFor(t);
      const coins = Math.round(value) + tip;
      f.coins += coins;
      const qty = t.items.reduce((s, it) => s + it.q, 0);
      f.xp += qty;
      const sp = t.items.filter((it) => it.c === 'special').reduce((s, it) => s + it.q, 0);
      if (sp) f.stats.special = (f.stats.special ?? 0) + sp;
      f.stats.delivered += 1;
      f.trucks = f.trucks.filter((x) => x.id !== t.id);
      ev.push({ e: 'delivered', id: t.id, coins, tip });
      break;
    }
    case 'dismiss':
      if (!f.trucks.some((x) => x.id === a.id)) return reject(ev, a.t, 'no truck');
      f.trucks = f.trucks.filter((x) => x.id !== a.id);
      break;
    case 'buySeeds': {
      if (!f.unlocked.includes(a.c)) return reject(ev, a.t, 'locked');
      const n = Math.max(1, Math.min(50, Math.floor(a.n)));
      const cost = n * CANDY[a.c].seed;
      if (f.coins < cost) return reject(ev, a.t, 'coins');
      f.coins -= cost;
      f.seeds[a.c] = (f.seeds[a.c] ?? 0) + n;
      break;
    }
    case 'unlock': {
      const c = CANDY[a.c];
      if (!c || f.unlocked.includes(a.c)) return reject(ev, a.t, 'already');
      if (lvBefore < c.level) return reject(ev, a.t, 'level');
      if (f.coins < c.unlock) return reject(ev, a.t, 'coins');
      f.coins -= c.unlock;
      f.unlocked.push(a.c);
      f.seeds[a.c] = (f.seeds[a.c] ?? 0) + 3;
      // A new candy comes with its first plot (plots keep their candy), so it can be sown at once.
      const lot = nextLot(f.plots);
      if (lot) f.plots.push({ x: lot.x, y: lot.y, candy: a.c, stage: 'empty' });
      break;
    }
    case 'buyPlot': {
      if (!f.unlocked.includes(a.c)) return reject(ev, a.t, 'locked');
      if (f.plots.some((p) => p.x === a.x && p.y === a.y)) return reject(ev, a.t, 'taken');
      const next = f.plots.some((p) => Math.abs(p.x - a.x) + Math.abs(p.y - a.y) === 1);
      if (!next) return reject(ev, a.t, 'not next to your land');
      const price = plotPrice(f.plots.length + 1);
      if (f.coins < price) return reject(ev, a.t, 'coins');
      f.coins -= price;
      f.plots.push({ x: Math.round(a.x), y: Math.round(a.y), candy: a.c, stage: 'empty' });
      // Two seeds come with the land, so a plot bought with the last coins is never bare.
      f.seeds[a.c] = (f.seeds[a.c] ?? 0) + 2;
      break;
    }
    case 'setCandy':
      // A plot grows the candy it was bought for, for good: another candy needs another plot.
      return reject(ev, a.t, 'fixed');
    case 'sellCoop': {
      if (f.rush) return reject(ev, a.t, 'rush');
      // The Candy Co-op always takes stored candy, at half today's price: a floor, never the best deal.
      const n = Math.min(a.n, f.pantry[a.c] ?? 0);
      if (n < 1) return reject(ev, a.t, 'none');
      const coins = n * coopPrice(f.mult, a.c);
      f.pantry[a.c] = (f.pantry[a.c] ?? 0) - n;
      f.coins += coins;
      ev.push({ e: 'soldCoop', c: a.c, n, coins });
      break;
    }
    case 'buyFert': {
      const n = Math.max(1, Math.min(20, Math.floor(a.n)));
      if (f.coins < n * FERTILISER_PRICE) return reject(ev, a.t, 'coins');
      f.coins -= n * FERTILISER_PRICE;
      f.fert += n;
      break;
    }
    case 'fert': {
      const p = f.plots[a.i];
      if (!p || p.fert || (p.stage !== 'dry' && p.stage !== 'growing') || isRipe(p, now)) return reject(ev, a.t, 'cannot');
      if (f.fert < 1) return reject(ev, a.t, 'none');
      f.fert -= 1;
      p.fert = true;
      if (p.stage === 'growing' && p.readyAt !== undefined) p.readyAt = now + (p.readyAt - now) / 2;
      break;
    }
    case 'buySlot': {
      if (f.stallSlots >= STALL_MAX) return reject(ev, a.t, 'max');
      const cost = slotPrice(f.stallSlots);
      if (f.coins < cost) return reject(ev, a.t, 'coins');
      f.coins -= cost;
      f.stallSlots += 1;
      break;
    }
    case 'seen':
      f.unread = 0;
      break;
  }
  const lvAfter = level(f);
  if (lvAfter > lvBefore) ev.push({ e: 'levelUp', level: lvAfter });
  f.lastAt = Math.max(f.lastAt, now);
};

/** Applies a list of stamped actions to a copy of the farm. */
export const applyAll = (farm: Farm, actions: Stamped[]): { farm: Farm; events: FarmEvent[] } => {
  const f = structuredClone(farm);
  const ev: FarmEvent[] = [];
  for (const a of actions) step(f, a, a.at, ev);
  return { farm: f, events: ev };
};

/** What the farm looks like at `now` without changing it (trucks that have arrived since). */
export const catchUp = (farm: Farm, now: number): { farm: Farm; events: FarmEvent[] } => {
  const f = structuredClone(farm);
  const ev: FarmEvent[] = [];
  arrive(f, now, ev);
  return { farm: f, events: ev };
};

/** Simple shape check for anything read back from storage. */
export const isFarm = (x: unknown): x is Farm =>
  !!x && typeof x === 'object' && (x as Farm).v === 1 && Array.isArray((x as Farm).plots) && Array.isArray((x as Farm).trucks);

/** Fills in fields added after a farm was first saved. */
export const normalize = (f: Farm): Farm => {
  f.stallSlots ??= STALL_START;
  f.priceDay ??= '';
  f.mult ??= {};
  f.sales ??= [];
  f.unread ??= 0;
  return f;
};

export { CANDY_IDS };

/** A fresh Daily Rush farm for a day, on the player's own plots (or the day's own six for a farm with none). */
export const newRushFarm = (day: string, start: number, own?: RushPlot[] | null): Farm => {
  const mine = own?.length ? own.map((p) => ({ x: p.x, y: p.y, candy: p.candy })) : null;
  const plan = rushPlanFor(day, mine);
  const f = newFarm(`rush:${day}`, start);
  f.coins = 0;
  f.fert = 0;
  f.trucks = [];
  f.truckSeq = 0;
  f.stats.trucks = 0;
  f.unlocked = [...new Set(plan.plots.map((p) => p.candy))];
  f.seeds = Object.fromEntries(f.unlocked.map((c) => [c, 999]));
  f.plots = plan.plots.map((p) => ({ ...p, stage: 'empty' as const }));
  f.rush = { day, start, end: start + plan.length * 1000, next: 0, ...(mine ? { own: mine } : {}) };
  arrive(f, start, []);
  return f;
};
