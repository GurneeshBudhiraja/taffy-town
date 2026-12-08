// The ten candies and the numbers that drive the farm. Tuned by playing; see docs/candy-farm.md.

export type CandyId = 'lollipop' | 'gumdrop' | 'cane' | 'jellybean' | 'cotton' | 'choco' | 'marsh' | 'licorice' | 'rock' | 'caramel' | 'special';

export type Candy = {
  id: CandyId;
  name: string;
  /** Seconds to grow once watered. */
  grow: number;
  /** Coins a fresh crate is worth (today's price before market moves). */
  price: number;
  /** Coins per seed. */
  seed: number;
  /** Coins to unlock, and the level needed. 0 / 1 = open from the start. */
  unlock: number;
  level: number;
  /** Main colour, used for chips and fallbacks. */
  color: string;
};

export const CANDIES: Candy[] = [
  { id: 'lollipop', name: 'Lollipop', grow: 10, price: 4, seed: 1, unlock: 0, level: 1, color: '#ff5c8a' },
  { id: 'gumdrop', name: 'Gumdrop', grow: 20, price: 6, seed: 1, unlock: 0, level: 1, color: '#43c06d' },
  { id: 'cane', name: 'Candy cane', grow: 30, price: 9, seed: 2, unlock: 40, level: 2, color: '#e8384f' },
  { id: 'jellybean', name: 'Jelly bean', grow: 45, price: 12, seed: 3, unlock: 80, level: 3, color: '#8a5cf6' },
  { id: 'cotton', name: 'Cotton candy', grow: 60, price: 15, seed: 4, unlock: 140, level: 4, color: '#7cc8ff' },
  { id: 'choco', name: 'Chocolate', grow: 90, price: 20, seed: 5, unlock: 220, level: 5, color: '#8b5a3c' },
  { id: 'marsh', name: 'Marshmallow', grow: 150, price: 28, seed: 7, unlock: 340, level: 6, color: '#f4d7e6' },
  { id: 'licorice', name: 'Licorice', grow: 240, price: 40, seed: 10, unlock: 520, level: 7, color: '#3a2b3f' },
  { id: 'rock', name: 'Rock candy', grow: 360, price: 55, seed: 14, unlock: 760, level: 8, color: '#5fd4d0' },
  { id: 'caramel', name: 'Caramel apple', grow: 480, price: 70, seed: 18, unlock: 1000, level: 9, color: '#d98a2b' },
];

/**
 * The Candy of the Day: a Redditor's invention from the Candy Lab, a different one every day. Every
 * farm gets free seeds of it that day, and the vans pay double for it. Its look comes from the recipe.
 */
export const SPECIAL: Candy = { id: 'special', name: 'Candy of the Day', grow: 40, price: 14, seed: 2, unlock: 0, level: 1, color: '#ff4fa3' };
export const CANDY: Record<CandyId, Candy> = Object.fromEntries([...CANDIES, SPECIAL].map((c) => [c.id, c])) as Record<CandyId, Candy>;
/** Every candy id, the Candy of the Day included. */
export const CANDY_IDS: CandyId[] = [...CANDIES.map((c) => c.id), 'special'];
/** The ten candies anyone can grow and invent with. */
export const GROWN_IDS: CandyId[] = CANDIES.map((c) => c.id);

/** Experience needed to reach each level (index = level - 1). One crate delivered = 1 xp. */
// Early levels come quickly (a new player unlocks candy cane within a session); later ones take days.
export const LEVEL_XP = [0, 8, 20, 36, 56, 95, 150, 230, 340, 480, 660];

export const levelFor = (xp: number): number => {
  let l = 1;
  for (let i = 0; i < LEVEL_XP.length; i++) if (xp >= LEVEL_XP[i]!) l = i + 1;
  return l;
};

/** How hard trucks are at a level: how often they come, how many can wait, order size, and slack. */
export const truckRules = (level: number) => {
  // A gentle start, then one small step up every level or two: more vans, bigger and more mixed
  // orders, less patience. No single level turns the game into a wall.
  if (level <= 2) return { every: 60, gate: 3, min: 2, max: 3, kinds: 1, slack: 4 };
  if (level <= 3) return { every: 50, gate: 3, min: 2, max: 4, kinds: 1, slack: 3 };
  if (level <= 5) return { every: 38, gate: 4, min: 3, max: 5, kinds: 2, slack: 2 };
  if (level <= 7) return { every: 32, gate: 5, min: 3, max: 6, kinds: 2, slack: 1.7 };
  if (level <= 9) return { every: 28, gate: 5, min: 4, max: 6, kinds: 3, slack: 1.5 };
  return { every: 24, gate: 6, min: 4, max: 7, kinds: 3, slack: 1.35 };
};

/**
 * How many crates of one candy a pantry jar holds. Candy picked when its jar is full is sold to the
 * Candy Co-op on the spot (half price), so a farm cannot pile up a mountain of candy that fills every
 * van at once: orders have to be grown.
 */
export const jarSize = (level: number): number => (level <= 3 ? 6 : level <= 7 ? 8 : 10);

/** Seconds a ripe crop waits (only while playing) before it melts into the soil. */
export const meltAfter = (level: number, grow: number): number => {
  // Long enough that a player who looks away for a moment does not lose candy again and again (in the
  // playtest a ten-year-old lost more than one a minute at level 8 with 1.5x); a focused player never
  // gets near it, so the pressure comes from the vans, not from melting.
  if (level <= 3) return Math.max(45, grow * 3);
  if (level <= 7) return Math.max(35, grow * 2.5);
  return Math.max(30, grow * 2);
};

/** Price of the n-th plot (n counts all plots you will own after buying). */
export const plotPrice = (n: number): number => Math.round(20 * Math.pow(1.3, Math.max(0, n - 4)));

export const FERTILISER_PRICE = 12;
/** Seconds of play for a crate left in the basket to drop to its lowest value. */
export const BASKET_FADE = 120;
/** Lowest share of its price a crate in the basket can fall to. */
export const BASKET_FLOOR = 0.5;
/** Trucks pay this much more than a crate's price, before the speed tip. */
export const TRUCK_MARKUP = 1.25;
/** Largest speed tip, as a share of the order's pay. */
export const TIP_MAX = 0.3;

/** The candies a beginner grows first: the feed card's price headline and the Rush pick from these. */
export const STARTER_IDS: CandyId[] = ['lollipop', 'gumdrop', 'cane', 'jellybean'];

export const isCandyId = (c: unknown): c is CandyId => typeof c === 'string' && (CANDY_IDS as string[]).includes(c);
