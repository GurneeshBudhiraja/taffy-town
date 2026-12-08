// Market rules shared by client and server: today's prices and what a stall may ask.
import { makeRng } from '../core';
import { CANDY, GROWN_IDS, type CandyId } from './candies';

export type Listing = {
  id: string;
  /** Seller's username, or '' for the house stall. */
  seller: string;
  c: CandyId;
  q: number;
  /** Coins per crate. */
  price: number;
  house?: boolean;
};

export type Sale = { at: number; buyer: string; c: CandyId; q: number; coins: number };
/** How many sales a farm keeps in its news. */
export const SALES_KEEP = 30;

/** The house stall always sells, a little above today's price, so the market works on day one. */
export const HOUSE_MARKUP = 1.3;
export const HOUSE_NAME = 'Candy Co-op';
export const STALL_START = 4;
export const STALL_MAX = 8;
export const slotPrice = (slots: number): number => 40 * (slots - STALL_START + 1);

/**
 * Today's price multiplier for each candy. A small daily wobble, plus supply: a candy the town
 * delivered a lot of yesterday is cheaper today, a scarce one dearer.
 */
export const dailyMult = (day: string, soldYesterday: Partial<Record<CandyId, number>>): Record<CandyId, number> => {
  const rng = makeRng(`prices:${day}`);
  const counts = GROWN_IDS.map((c) => soldYesterday[c] ?? 0);
  const total = counts.reduce((a, b) => a + b, 0);
  const avg = total / Math.max(1, counts.filter((n) => n > 0).length);
  const out = {} as Record<CandyId, number>;
  for (const c of GROWN_IDS) {
    const wobble = 0.88 + rng.next() * 0.24;
    const sold = soldYesterday[c] ?? 0;
    // Only lean on supply once there is enough of it to mean something.
    const supply = total >= 20 && avg > 0 ? Math.min(1.3, Math.max(0.7, 1 - 0.3 * Math.tanh((sold - avg) / avg))) : 1;
    out[c] = Math.round(wobble * supply * 100) / 100;
  }
  return out;
};

export const todayPrice = (mult: Partial<Record<CandyId, number>>, c: CandyId): number => Math.max(1, Math.round(CANDY[c].price * (mult[c] ?? 1)));

/** What the Candy Co-op pays for a stored crate: half today's price. */
export const coopPrice = (mult: Partial<Record<CandyId, number>>, c: CandyId): number => Math.max(1, Math.floor(todayPrice(mult, c) / 2));

/** The lowest and highest price a player may ask for a crate. */
export const priceBand = (mult: Partial<Record<CandyId, number>>, c: CandyId): [number, number] => {
  const p = todayPrice(mult, c);
  return [Math.max(1, Math.ceil(p * 0.5)), Math.max(2, Math.floor(p * 1.5))];
};

export const housePrice = (mult: Partial<Record<CandyId, number>>, c: CandyId): number => Math.ceil(todayPrice(mult, c) * HOUSE_MARKUP);
