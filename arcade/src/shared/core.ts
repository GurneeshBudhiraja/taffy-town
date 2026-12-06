// Shared by client and server. Pure functions only (no platform imports).

export type GameId = 'signal' | 'cafe' | 'clue' | 'paint' | 'lunch';
export const GAME_IDS: GameId[] = ['signal', 'cafe', 'clue', 'paint', 'lunch'];

export type PostData = { game: GameId; day: string; custom?: string };

/** Day 1 of the daily series. Days are UTC calendar dates. */
export const EPOCH = '2026-12-01';

export const todayUTC = (now: Date = new Date()): string => now.toISOString().slice(0, 10);

export const dayNumber = (day: string): number => {
  const ms = Date.parse(day + 'T00:00:00Z') - Date.parse(EPOCH + 'T00:00:00Z');
  return Math.floor(ms / 86400000) + 1;
};

export const addDays = (day: string, n: number): string =>
  new Date(Date.parse(day + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10);

/** Milliseconds until the next UTC midnight (when the next daily appears). */
export const msToNextDay = (now: Date = new Date()): number => {
  const next = Date.parse(todayUTC(now) + 'T00:00:00Z') + 86400000;
  return next - now.getTime();
};

/** Deterministic 32-bit hash of a string (xmur3). */
export const hashString = (s: string): number => {
  let h = 1779033703 ^ s.length;
  for (let i = 0; i < s.length; i++) {
    h = Math.imul(h ^ s.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return (h ^= h >>> 16) >>> 0;
};

export type Rng = {
  next: () => number; // [0,1)
  int: (lo: number, hi: number) => number; // inclusive
  pick: <T>(arr: readonly T[]) => T;
  shuffle: <T>(arr: readonly T[]) => T[];
  chance: (p: number) => boolean;
};

/** Seeded RNG (mulberry32). Same seed gives the same sequence on client and server. */
export const makeRng = (seed: string | number): Rng => {
  let a = typeof seed === 'number' ? seed >>> 0 : hashString(seed);
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const int = (lo: number, hi: number) => lo + Math.floor(next() * (hi - lo + 1));
  return {
    next,
    int,
    pick: (arr) => arr[Math.floor(next() * arr.length)] as (typeof arr)[number],
    shuffle: (arr) => {
      const out = arr.slice();
      for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [out[i], out[j]] = [out[j]!, out[i]!];
      }
      return out;
    },
    chance: (p) => next() < p,
  };
};

/** Percentile helper: share of `others` strictly below `mine` (0..100). */
export const percentileBelow = (below: number, total: number): number =>
  total <= 0 ? 100 : Math.round((below / total) * 100);

export const GAME_META: Record<GameId, { title: string; tagline: string }> = {
  signal: { title: 'Full Bars', tagline: 'A few routers. One awkward flat. Get wifi to everyone.' },
  cafe: { title: 'Cafe Chaos', tagline: 'Seat today’s fussy guests so nobody storms out.' },
  lunch: { title: 'Lunch Bunch', tagline: 'Seat today’s fussy lunch guests so everyone’s happy.' },
  clue: { title: 'Odd Clue Out', tagline: 'One clue came from someone who never saw the word.' },
  paint: { title: 'Paint Line', tagline: 'Send the paint carts in the right order to finish the picture.' },
};
